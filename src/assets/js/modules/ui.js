import {
    getTableScrollbarPreference,
    getTempTableNamePreference,
    toggleStoredBoolean
} from './storage.js';
import { parseData } from './parser.js';
import { displayParsedData } from './displaystats.js';


// UI module for handling user interface elements and interactions

/**
 * Clears the result element and updates UI state
 * @param {HTMLElement} resultElement - The result container element
 * @param {Object} lang - Language object for text
 */
export function clearResultElement(resultElement, lang) {
    if (!resultElement) return;
    while (resultElement.firstChild) {
        resultElement.removeChild(resultElement.firstChild);
    }
    const resultControls = document.getElementById("resultControls");
    if (resultControls) resultControls.style.display = 'none';
    const resultStatus = document.getElementById("resultStatus");
    if (resultStatus) resultStatus.textContent = '';

    if(lang.buttonclear) {
        const clearButton = document.getElementById("clearButton");
        if (clearButton) clearButton.textContent = lang.buttonclear;
    }
}

/**
 * Clears the textarea or result based on current state
 * @param {Object} lang - Language object for text
 */
export function clearResult(lang) {
    const resultElement = document.getElementById("result");
    if (resultElement.children.length > 0) {
        clearResultElement(resultElement, lang);
    } else {
        document.getElementById("statiotext").value = '';
    }
}

/**
 * Toggles the visibility of a checkmark and updates localStorage
 * @param {HTMLElement} checkmarkSpan - The checkmark element
 * @param {string} storageKey - The localStorage key
 */
export function toggleCheckmark(checkmarkSpan, storageKey) {
    const newValue = toggleStoredBoolean(storageKey);
    checkmarkSpan.style.display = newValue ? '' : 'none';
    checkmarkSpan.parentElement?.setAttribute('aria-pressed', newValue);
}

/**
 * Includes example text in the textarea
 * @param {boolean} value - Whether to show example
 * @param {Object} lang - Language object containing example text
 */
export function includeExample(value, lang) {
    const txt = document.getElementById("statiotext");
    txt.value = value ? lang.sampleoutput : "";
}

export function parseText(lang) {
    clearResultElement(document.getElementById("result"), lang);

    const iotext = document.getElementById("statiotext").value;
    const showScrollbar = getTableScrollbarPreference();
    const parsedData = parseData(iotext, lang);
    displayParsedData(parsedData, showScrollbar, lang, getTempTableNamePreference());

    if (lang.buttonclearresult) {
        document.getElementById("clearButton").textContent = lang.buttonclearresult;
    }

    toggleResultControls(parsedData.data.length > 0);
    const resultStatus = document.getElementById("resultStatus");
    if (resultStatus) resultStatus.textContent = lang.resultsready || '';
    return parsedData;
}

/**
 * Initializes the scroll-to-top button functionality
 */
export function initializeScrollToTop() {
    const scrollToTopButton = document.getElementById('scrollToTop');
    if (!scrollToTopButton) return;

    window.addEventListener('scroll', () => {
        if ((window.scrollY ?? window.pageYOffset ?? 0) > 100) {
            scrollToTopButton.classList.add('visible');
        } else {
            scrollToTopButton.classList.remove('visible');
        }
    });
    
    scrollToTopButton.addEventListener('click', () => {
        window.scrollTo({
            top: 0,
            behavior: 'smooth'
        });
    });
}

let restoreDisplayedTableNames = null;

/**
 * Returns the element Copy Result copies. Table names that are shortened on
 * screen are swapped for their full names until restoreCopyTarget() runs, so
 * the clipboard always gets the full names.
 * @returns {HTMLElement} The result container
 */
export function getCopyTarget() {
    restoreCopyTarget();

    const resultElement = document.getElementById('result');
    const cells = [...(resultElement?.querySelectorAll?.('td[data-full-name]') ?? [])];
    const displayed = cells.map(td => td.textContent);

    cells.forEach(td => {
        td.textContent = td.dataset.fullName;
    });

    restoreDisplayedTableNames = () => {
        cells.forEach((td, i) => {
            td.textContent = displayed[i];
        });
    };

    return resultElement;
}

/**
 * Puts the displayed (shortened) table names back after a copy
 */
export function restoreCopyTarget() {
    if (restoreDisplayedTableNames) {
        restoreDisplayedTableNames();
        restoreDisplayedTableNames = null;
    }
}

/**
 * Initializes clipboard functionality
 * @param {Object} lang - Language object for button text
 */
export async function copyResultText() {
    const result = getCopyTarget();
    const text = result?.innerText || result?.textContent || '';
    restoreCopyTarget();

    if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        return;
    }

    const textarea = document.createElement('textarea');
    textarea.value = text;
    textarea.style.position = 'fixed';
    textarea.style.opacity = '0';
    document.body.appendChild(textarea);
    textarea.select();
    const copied = typeof document.execCommand === 'function'
        && document.execCommand('copy');
    textarea.remove();

    if (!copied) {
        throw new Error('Unable to copy result');
    }
}

export function initializeClipboard(lang) {
    const button = document.getElementById('copyResultButton');
    if (!button) return;

    let restoreTimer;
    button.addEventListener('click', async () => {
        try {
            await copyResultText();
            button.textContent = (window.langText || lang).buttoncopyresultmessage;
            clearTimeout(restoreTimer);
            restoreTimer = setTimeout(() => {
                button.textContent = (window.langText || lang).buttoncopyresult;
            }, 2000);
        } catch (error) {
            console.error('Failed to copy text:', error);
        }
    });
}

/**
 * Shows the checkmark next to the selected temp table name option
 * @param {string} mode - 'queryName', 'shorten' or 'doNotChange'
 */
export function updateTempTableNameChecks(mode) {
    document.querySelectorAll('[data-temp-table-names]').forEach(item => {
        const check = item.querySelector('.bi-check');
        if (check) {
            check.style.display = item.dataset.tempTableNames === mode ? '' : 'none';
        }
        item.setAttribute('aria-pressed', item.dataset.tempTableNames === mode);
    });
}

/**
 * Shows or hides the result controls based on data presence
 * @param {boolean} hasData - Whether there is data to display
 */
export function toggleResultControls(hasData) {
    const resultControls = document.getElementById("resultControls");
    if (resultControls) resultControls.style.display = hasData ? 'block' : 'none';
}

/**
 * Initializes all UI components
 * @param {Object} lang - Language object for text
 */
export function initializeUI(lang) {
    // Initialize scroll-to-top functionality
    initializeScrollToTop();
    
    // Initialize clipboard
    initializeClipboard(lang);
    
    // Set up scrollbar option
    if(getTableScrollbarPreference()) {
        const scrollbarOption = document.getElementById("scrollbarOptionCheck");
        if (scrollbarOption) {
            scrollbarOption.style.display = '';
            scrollbarOption.parentElement?.setAttribute('aria-pressed', 'true');
        }
    }
    
    // Set up button handlers
    setupButtonHandlers(lang);
}

/**
 * Sets up button click handlers
 * @param {Object} lang - Language object for text
 */
function setupButtonHandlers(lang) {
    // Parse button
    const parseButton = document.getElementById('parseButton');
    if (parseButton) parseButton.onclick = function() {
        parseText(window.langText || lang);
    };

    // Clear button
    const clearButton = document.getElementById('clearButton');
    if (clearButton) clearButton.onclick = function() {
        clearResult(window.langText || lang);
    };

    // Example option
    const exampleOption = document.getElementById('exampleOptionCheck')?.parentElement;
    if (exampleOption) exampleOption.onclick = function(e) {
        e.preventDefault();
        includeExample(true, window.langText || lang);
    };

    // Scrollbar option
    const scrollbarOption = document.getElementById('scrollbarOptionCheck')?.parentElement;
    if (scrollbarOption) scrollbarOption.onclick = function(e) {
        e.preventDefault();
        toggleCheckmark(document.getElementById("scrollbarOptionCheck"), 'tableScrollbar');
    };
} 