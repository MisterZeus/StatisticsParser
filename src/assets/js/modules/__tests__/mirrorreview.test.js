import { describe, it, expect } from 'vitest';
import { readFileSync } from 'node:fs';
import { parseData } from '../parser.js';
import { toggleCheckmark, updateTempTableNameChecks, parseText } from '../ui.js';

const lang = JSON.parse(readFileSync('src/public/data/languagetext-en.json', 'utf8').replace(/^\uFEFF/, ''));
const execution = (cpu, elapsed) =>
    ` SQL Server Execution Times:\n   CPU time = ${cpu} ms,  elapsed time = ${elapsed} ms.\n`;
const executionTotal = text => {
    const { cpu, elapsed } = parseData(text, lang).total.executiontotal;
    return [cpu, elapsed];
};

describe('summary rows', () => {
    it('counts fast queries', () => {
        expect(executionTotal(execution(0, 3).repeat(10))).toEqual([0, 30]);
    });

    it('counts a first execution that took as long as the compile', () => {
        const compile = 'SQL Server parse and compile time: \n   CPU time = 15 ms, elapsed time = 20 ms.\n';
        expect(executionTotal(compile + execution(15, 21))).toEqual([15, 21]);
    });

    it('still leaves out a real summary', () => {
        expect(executionTotal(execution(10, 20) + execution(30, 40) + execution(40, 62))).toEqual([40, 60]);
    });
});

describe('malformed time lines', () => {
    it('do not freeze the page', () => {
        const start = performance.now();
        parseData(` SQL Server Execution Times:\n CPU time = ${' '.repeat(50000)}x, elapsed time = 1 ms`, lang);
        expect(performance.now() - start).toBeLessThan(1000);
    });
});

describe('screen reader support', () => {
    it('says which options are on', () => {
        document.body.innerHTML = `
            <a id="bars"><span></span></a>
            <a data-temp-table-names="shorten"><span class="bi-check"></span></a>
            <a data-temp-table-names="doNotChange"><span class="bi-check"></span></a>`;
        localStorage.clear();
        toggleCheckmark(document.querySelector('#bars span'), 'tableScrollbar');
        updateTempTableNameChecks('shorten');
        expect([...document.querySelectorAll('a')].map(a => a.getAttribute('aria-pressed')))
            .toEqual(['true', 'true', 'false']);
        localStorage.clear();
    });

    it('announces the results briefly', () => {
        document.body.innerHTML = `<textarea id="statiotext"></textarea><button id="clearButton"></button>
            <div id="resultControls"></div><div id="resultStatus"></div><div id="result"></div>`;
        document.getElementById('statiotext').value = execution(1, 20);
        parseText(lang);
        expect(document.getElementById('resultStatus').textContent).toBe(lang.resultsready);
        expect(document.getElementById('result').style.display).toBe('');
    });
});
