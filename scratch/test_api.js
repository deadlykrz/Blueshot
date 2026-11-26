const fetch = require('node-fetch');
async function check() {
    const action = 'dance';
    try {
        const res = await fetch(`https://nekos.best/api/v2/${action}`);
        if (res.ok) {
            const data = await res.json();
            console.log('Nekos.best dance:', data.results[0].url);
        } else {
            console.log('Nekos.best dance failed:', res.status);
        }
    } catch (e) {
        console.log('Nekos.best error:', e.message);
    }
}
check();
