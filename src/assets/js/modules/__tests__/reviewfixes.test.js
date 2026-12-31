import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readFileSync } from 'fs';
import { JSDOM } from 'jsdom';
import { parseData, rowEnum } from '../parser.js';
import { displayParsedData } from '../displaystats.js';
import { initalizeDocument } from '../../../../initialize.js';
import langEn from '../../../../public/data/languagetext-en.json';
import langEs from '../../../../public/data/languagetext-es.json';
import langPt from '../../../../public/data/languagetext-pt-br.json';

const pageHtml = readFileSync('src/index.html', 'utf8');
const counterScript = readFileSync('src/public/goatcounter.js', 'utf8');
const io = (name, stats = 'Scan count 1, logical reads 2.') => `Table '${name}'. ${stats}`;

function show(text, lang = langEn) {
    document.body.innerHTML = '<div id="result"></div>';
    displayParsedData(parseData(text, lang), false, lang);
    return document.getElementById('result');
}

describe('visitor counter', () => {
    const counterFor = search => {
        const { window } = new JSDOM(pageHtml, { url: `https://greeky.org/StatisticsParser/${search}`, runScripts: 'outside-only' });
        window.eval(counterScript);
        return window.document.querySelectorAll('script[data-goatcounter]').length;
    };

    it('should be on the page', () => {
        expect(pageHtml).toContain('<script src="./goatcounter.js"></script>');
    });

    it('should load on ordinary visits', () => {
        expect(counterFor('')).toBe(1);
        expect(counterFor('?lang=es')).toBe(1);
        expect(counterFor('#main-content')).toBe(1);
    });

    it('should never load when the address carries pasted statistics', () => {
        expect(counterFor('?data=Table%20secret')).toBe(0);
        expect(counterFor('?lang=es&data=Table%20secret')).toBe(0);
        expect(counterFor('#data=Table%20secret')).toBe(0);
        expect(counterFor('?lang=es#data=Table%20secret')).toBe(0);
    });
});

describe('time labels', () => {
    it.each([['en', langEn], ['es', langEs], ['pt-br', langPt]])('should label compile and execution times correctly (%s)', (_, lang) => {
        const time = `   ${lang.cputime}5 ms, ${lang.elapsedtime}6 ms.`;
        const tables = show([lang.compiletime, time, lang.executiontime, time].join('\n'), lang).querySelectorAll('table');
        expect(tables[0].querySelector('tbody td').textContent).toBe(lang.compiletime);
        expect(tables[1].querySelector('tbody td').textContent).toBe(lang.executiontime);
    });
});

describe('completion time', () => {
    it.each([
        ['2025-05-27T23:32:37.8122685-04:00', '5/27/2025 23:32:37.8122685 -04:00'],
        ['2025-05-27T00:32:37.8122685+13:00', '5/27/2025 00:32:37.8122685 +13:00'],
        ['2025-13-45T10:32:37.8122685-04:00', '2025-13-45T10:32:37.8122685-04:00']
    ])('should keep the server clock time of %s', (input, expected) => {
        expect(show(`Completion time: ${input}`).querySelector('.strong-text').textContent.replace(/\s+/g, ' ')).toBe(`Completion time: ${expected}`);
    });
});

describe('input that used to stop parsing', () => {
    it.each([langEn.executiontime, langEn.compiletime])('should show a heading with no times after it as text: %s', heading => {
        expect(show(`${io('T')}\n${heading}`).textContent).toContain(heading);
        // The line after the heading must not be lost
        const result = parseData(`${heading}\n${io('T')}`, langEn);
        expect(result.data.map(row => row.rowtype)).toEqual([rowEnum.Info, rowEnum.IO]);
    });

    it('should accept a segment line with no table line before it', () => {
        const result = parseData(io('T', 'Segment reads 5, segment skipped 2.'), langEn);
        expect(result.data[0].data).toHaveLength(1);
        expect(result.data[0].data[0]).toMatchObject({ table: 'T', segmentreads: 5, segmentskipped: 2 });
        expect(result.total.iototal.total.segmentreads).toBe(5);
    });

    it('should show the known columns when one is unknown', () => {
        const table = show(io('T', 'Scan count 1, logical reads 2, weird reads 3, physical reads 4.')).querySelector('.dt-container');
        expect([...table.querySelectorAll('tbody td')].map(td => td.textContent)).toEqual(['1', 'T', '1', '2', '4', '100.000%']);
    });

    it('should treat other lines starting with "Table" as text', () => {
        expect(parseData('Table created ok', langEn).data).toEqual([expect.objectContaining({ rowtype: rowEnum.Info, text: 'Table created ok' })]);
    });

    it('should not add an empty error line when the text ends at an error', () => {
        expect(parseData('Msg 207, Level 16', langEn).data).toHaveLength(1);
    });
});

describe('segment lines', () => {
    const rows = segments => parseData([io('A'), io('A', segments), io('B')].join('\n'), langEn).data[0].data
        .map(row => [row.rownumber, row.table, row.logical, row.segmentreads, row.segmentskipped]);

    it('should join the row above, even when they are zero, without skipping a row number', () => {
        expect(rows('Segment reads 0, segment skipped 0.')).toEqual([[1, 'A', 2, 0, 0], [2, 'B', 2, 0, 0]]);
        expect(rows('Segment reads 3, segment skipped 1.')).toEqual([[1, 'A', 2, 3, 1], [2, 'B', 2, 0, 0]]);
    });

    it('should not be added to a different table', () => {
        const [group] = parseData([io('A'), io('B', 'Segment reads 3, segment skipped 1.')].join('\n'), langEn).data;
        expect(group.data.map(row => [row.table, row.segmentreads])).toEqual([['A', 0], ['B', 3]]);
    });
});

describe('wide tables', () => {
    it('should keep header, rows and totals in one table, so all of it scrolls together', () => {
        const container = show(io('T')).querySelector('.dt-container');
        expect(container.querySelectorAll('table')).toHaveLength(1);
        expect(container.querySelectorAll('thead, tbody, tfoot')).toHaveLength(3);
    });
});

describe('page', () => {
    const files = { en: langEn, es: langEs, 'pt-br': langPt };
    const copyButton = () => document.getElementById('copyResultButton');
    const textarea = () => document.getElementById('statiotext');
    const showExample = () => document.getElementById('exampleText').click();

    async function switchTo(code) {
        document.querySelector(`[data-lang="${code}"]`).click();
        await vi.waitFor(() => expect(document.documentElement.lang).toBe(files[code].langvalue));
    }

    beforeEach(async () => {
        window.history.replaceState({}, '', '/');
        document.body.innerHTML = new DOMParser().parseFromString(pageHtml, 'text/html').body.innerHTML;
        vi.stubGlobal('fetch', vi.fn(async file => ({ ok: true, json: async () => files[file.match(/languagetext-(.+)\.json/)[1]] })));
        Object.defineProperty(navigator, 'clipboard', { configurable: true, value: { writeText: vi.fn().mockResolvedValue() } });
        await initalizeDocument();
    });

    afterEach(() => {
        vi.useRealTimers();
        vi.unstubAllGlobals();
        delete navigator.clipboard;
    });

    it('should not add history entries when loading or switching language', async () => {
        const before = window.history.length;
        await switchTo('es');
        expect(window.history.length).toBe(before);
        expect(window.location.search).toBe('?lang=es');
    });

    it.each(['#data=', '?data='])('should show the statistics in a %s link', async prefix => {
        const text = `${io('100% & #1 + más')}\n${io('U')}`;
        window.history.replaceState({}, '', `/${prefix}${encodeURIComponent(text)}`);
        await initalizeDocument();
        expect(textarea().value).toBe(text);
        expect(document.getElementById('result').textContent).toContain('100% & #1 + más');

        // The link survives a language switch
        await switchTo('es');
        expect(window.location.href).toContain(prefix.slice(1) + 'Table');
    });

    it('should prefer #data= when a link has both', async () => {
        window.history.replaceState({}, '', '/?data=old#data=new');
        await initalizeDocument();
        expect(textarea().value).toBe('new');
    });

    it('should follow a new #data= link in an open page, and leave text alone for other anchors', async () => {
        window.location.hash = `data=${encodeURIComponent(io('Second'))}`;
        await vi.waitFor(() => expect(textarea().value).toBe(io('Second')));

        textarea().value = 'typed since';
        const moved = new Promise(resolve => window.addEventListener('hashchange', resolve, { once: true }));
        window.location.hash = 'main-content';
        await moved;
        expect(textarea().value).toBe('typed since');
    });

    it('should set the page language', async () => {
        expect(document.documentElement.lang).toBe('en');
        await switchTo('pt-br');
        expect(document.getElementById('introText').lang).toBe('en');
    });

    it('should show the example in the current language', async () => {
        await switchTo('es');
        showExample();
        expect(textarea().value).toBe(langEs.sampleoutput.replace(/\r\n?/g, '\n'));
    });

    it('should swap an unedited example when the language changes, but never edited text', async () => {
        showExample();
        await switchTo('es');
        expect(textarea().value).toBe(langEs.sampleoutput.replace(/\r\n?/g, '\n'));

        textarea().value += 'mine';
        const edited = textarea().value;
        await switchTo('en');
        expect(textarea().value).toBe(edited);
    });

    it('should show the copy message in the current language and always restore the button', async () => {
        await switchTo('es');
        vi.useFakeTimers();
        copyButton().click();
        await vi.advanceTimersByTimeAsync(500);
        expect(copyButton().textContent).toBe(langEs.buttoncopyresultmessage);
        copyButton().click();
        await vi.advanceTimersByTimeAsync(1900);
        expect(copyButton().textContent).toBe(langEs.buttoncopyresultmessage);
        await vi.advanceTimersByTimeAsync(200);
        expect(copyButton().textContent).toBe(langEs.buttoncopyresult);
    });
});
