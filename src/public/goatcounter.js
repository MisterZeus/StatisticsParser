// Not inline in index.html, because the page's security policy only runs scripts from files
if (![location.search, location.hash.slice(1)].some(part => new URLSearchParams(part).has('data'))) {
    const counter = document.createElement('script');
    counter.dataset.goatcounter = 'https://greeky.goatcounter.com/count';
    counter.async = true;
    counter.src = 'https://gc.zgo.at/count.v5.js';
    counter.integrity = 'sha384-atnOLvQb9t+jTSipvd75X2yginT4PjVbqDdlJAmxMm+wYElFmeR6EmLP5bYeoRVQ';
    counter.crossOrigin = 'anonymous';
    document.head.append(counter);
}
