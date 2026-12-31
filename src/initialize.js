/**
 * Document initialization logic - extracted for testability.
 * Handles language setup, URL params, clipboard, scroll-to-top, and button handlers.
 */
import { initializeLanguage } from './assets/js/modules/language.js';
import {
    initializeUI,
    parseText,
    updateTempTableNameChecks
} from './assets/js/modules/ui.js';
import {
    getTempTableNamePreference,
    setTempTableNamePreference
} from './assets/js/modules/storage.js';

export async function initalizeDocument() {
    const urlParams = new URLSearchParams(window.location.search);
    const languageType = urlParams.get('lang') || 'en';

    // Initialize language
    window.langText = await initializeLanguage(languageType);

    // Initialize UI
    initializeUI(window.langText);

    document.querySelectorAll('[data-lang]').forEach(element => {
        element.addEventListener('click', async function (e) {
            e.preventDefault();
            const oldExample = window.langText.sampleoutput;
            window.langText = await initializeLanguage(this.dataset.lang);

            // Swap an unedited example for the new language's one. Textareas turn \r\n into \n.
            const textarea = document.getElementById("statiotext");
            if (oldExample && textarea.value === oldExample.replace(/\r\n?/g, '\n')) {
                textarea.value = window.langText.sampleoutput;
            }
            if (textarea.value) {
                parseText(window.langText);
            }
        });
    });

    // Temp table names option
    updateTempTableNameChecks(getTempTableNamePreference());

    document.querySelectorAll('[data-temp-table-names]').forEach(element => {
        element.addEventListener('click', function (e) {
            e.preventDefault();
            setTempTableNamePreference(this.dataset.tempTableNames);
            updateTempTableNameChecks(getTempTableNamePreference());

            // Redraw results that are already showing
            if (document.getElementById('result').children.length > 0) {
                parseText(window.langText);
            }
        });
    });

    // Parse URL-provided data after all handlers have been registered.
    // Browsers never send the part after # to a server, so #data= keeps the statistics private.
    // Older ?data= links still work, but the web host receives their text.
    const getHashData = () => new URLSearchParams(window.location.hash.slice(1)).get('data');
    const showLinkedData = data => {
        if (data) {
            document.getElementById("statiotext").value = data;
            parseText(window.langText);
        }
    };
    showLinkedData(getHashData() || urlParams.get('data'));

    // Opening another #data= link in the same tab does not reload the page
    window.addEventListener('hashchange', () => showLinkedData(getHashData()));
}
