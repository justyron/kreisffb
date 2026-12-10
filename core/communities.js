// Set actual Telegram invitation/public links here. Empty values deliberately stay disabled.
const communityUrls = {camp: 'https://t.me/+9m8Wf85h-ec0YjU6', city: 'https://t.me/ukrainiansInFurstenfeldbruck', sich: ''};
for (const a of document.querySelectorAll('[data-community]')) {
 const url = communityUrls[a.dataset.community];
 if (!url || !/^https:\/\/t\.me\//i.test(url)) continue;
 a.href = url; a.target = '_blank'; a.rel = 'noopener noreferrer';
 a.removeAttribute('aria-disabled'); a.querySelector('.community-status')?.remove();
}
