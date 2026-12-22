import { app } from 'electron';

// Packaged builds put "beacon/x.y.z" in every page's user agent, ahead of the Chrome version. WhatsApp
// often misreads that and refuses to load with "WhatsApp works with Google Chrome 100+".
app.userAgentFallback = app.userAgentFallback.replace(/ beacon\/\S+/i, '');
