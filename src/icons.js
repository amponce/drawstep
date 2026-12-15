const paths={
 person:"M16 8a4 4 0 1 1-8 0 4 4 0 1 1 8 0M4 21v-1a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v1",
 learn:"M2 5Q7 3 12 6Q17 3 22 5V20Q17 18 12 21Q7 18 2 20ZM12 6v15",
 target:"M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M18 12a6 6 0 1 1-12 0 6 6 0 1 1 12 0M14 12a2 2 0 1 1-4 0 2 2 0 1 1 4 0",
 fast:"M2 5l9 7-9 7zM12 5l9 7-9 7z",
 expand:"M9 4H4v5m11-5h5v5M4 15v5h5m6 0h5v-5",
 practice:'M14 4l6 6m-4-8 6 6-3 1-9 9-3-1-1-3 9-9zM4 14l6 6M3 21l4-4M3 3l2 6 3 3 3-3-3-3zM15 14l5 6m-5 0 6-6',
 cards:'M8 5h10a2 2 0 0 1 2 2v13H8zM5 17 2 4l12-2M14 9l2.5 3.5L14 16l-2.5-3.5z',
 deck:'M2 7l10-5 10 5-10 5zM2 12l10 5 10-5M2 17l10 5 10-5',
 history:'M3 12a9 9 0 1 0 2-6L3 9m0-6v6h6m3-2v5l3 2',
 help:'M22 12a10 10 0 1 1-20 0 10 10 0 1 1 20 0M9 9a3 3 0 1 1 5 2.2c-1.4 1-2 1.5-2 2.8m0 3h.01',
 settings:'M9.6 3l.6-1h3.6l.8 2.4 2 .9 2.3-1 2.3 2.8-1.1 2.1.6 2 2.1 1-.9 3.8-2.5.1-1.3 1.7.1 2.4-3.5 1.5-1.7-2h-2l-1.7 2-3.5-1.5.1-2.4-1.3-1.7-2.5-.1-.9-3.8 2.1-1 .6-2-1.1-2.1 2.3-2.8 2.3 1 2-.9zM15.5 12a3.5 3.5 0 1 1-7 0 3.5 3.5 0 1 1 7 0',
 down:'M6 9l6 6 6-6', right:'M9 6l6 6-6 6',close:'M6 6l12 12M18 6 6 18',check:'M4 12l5 5L20 6',plus:'M12 4v16M4 12h16',
 clock:'M21 13a9 9 0 1 1-18 0 9 9 0 1 1 18 0M10 1h4m-2 3V1m0 12 4-4m2-3 2-2',
 pause:'M8 5v14m8-14v14',play:'M6 3l14 9-14 9z',refresh:'M20 10A8.5 8.5 0 0 0 5 6L3 9m0-6v6h6m-5 5a8.5 8.5 0 0 0 15 4l2-3m0 6v-6h-6',
 shuffle:'M3 6h3c4 0 8 12 12 12h3m-3-3 3 3-3 3M3 18h3q1.8 0 4-3m4-6q2.2-3 4-3h3m-3-3 3 3-3 3',
 hint:'M9 17c0-3-4-4-4-8a7 7 0 0 1 14 0c0 4-4 5-4 8zM10 21h4m-2-4v-5m-2-2 2 2 2-2',
 trophy:'M6 3h12v5q0 7-6 7T6 8zM6 5H2q0 6 5 6m11-6h4q0 6-5 6m-5 4v5m-5 1h10',
 land:'M2 19l8-14 4 7 3-4 6 11zM7 11l3 2 2-2',
 threat:'M5 4l7 3 7-3v8q0 5-7 9-7-4-7-9zM12 7v14',
 spell:'M14 2 4 14h7l-1 8 10-13h-7z',
 arrow:'M3 12h18m-7-7 7 7-7 7',sun:'M17 12a5 5 0 1 0-10 0 5 5 0 1 0 10 0M12 1v2m0 18v2M1 12h2m18 0h2M4 4l1.5 1.5m13 13L20 20M4 20l1.5-1.5m13-13L20 4',
 chart:'M4 20V10m8 10V4m8 16v-7',import:'M12 2v13m-5-5 5 5 5-5M3 15v6h18v-6',
 edit:'M3 21l5-1L21 7l-4-4L4 16zM14 6l4 4',heart:'M12 21 3 12C-2 5 7 0 12 7c5-7 14-2 9 5z',
 eye:'M1 12Q12-4 23 12 12 28 1 12zM15 12a3 3 0 1 1-6 0 3 3 0 1 1 6 0',
 undo:'M3 11h11a6 6 0 0 1 0 12M9 5l-6 6 6 6'
}
function icon(id,s=18){return '<svg aria-hidden="true" width="'+s+'" height="'+s+'" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="'+paths[id]+'"/></svg>'}
const logo='<svg width="39" height="40" viewBox="0 0 40 40" fill="none" aria-hidden="true"><g stroke="currentColor" stroke-width="1.7"><path d="M8 32 1 10l7-2 3 9M32 32l7-22-7-2-3 9M11 4h18v25l-9 7-9-7z"/></g><path fill="currentColor" d="M20 8Q21 17 27 18 21 19 20 29 19 19 13 18 19 17 20 8Z"/></svg>'
