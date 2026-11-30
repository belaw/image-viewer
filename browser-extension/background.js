const VIEWER_URL = "https://belaw.github.io/image-viewer/";
const MENU_ID = "open-in-image-viewer";

// Context menu entries persist across service worker restarts; create them once per install/update.
chrome.runtime.onInstalled.addListener(() => {
    chrome.contextMenus.create({
        id: MENU_ID,
        title: "Open in Image Viewer",
        contexts: ["image", "link"],
    });
});

chrome.contextMenus.onClicked.addListener((info, tab) => {
    if (info.menuItemId !== MENU_ID) return;
    const imageUrl = info.srcUrl ?? info.linkUrl;
    if (!imageUrl) return;
    const url = `${VIEWER_URL}?${new URLSearchParams({ image: imageUrl })}`;
    if (tab?.id !== undefined) chrome.tabs.update(tab.id, { url });
    else chrome.tabs.create({ url });
});
