// Même service worker que la version principale, avec un cache séparé.
self.VERSION_APP = {cache: 'coach-come-v', base: '../'};
importScripts('../sw.js?v=21');
