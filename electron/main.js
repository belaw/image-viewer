import { app, BrowserWindow, shell } from "electron";
import path from "node:path";
import { fileURLToPath } from "node:url";
import { getImageUrl } from "./image-url.js";

const appRoot = path.join(path.dirname(fileURLToPath(import.meta.url)), "..");

function createWindow() {
    const win = new BrowserWindow({
        width: 800,
        height: 600,
        show: false,
        autoHideMenuBar: true,
        backgroundColor: "#0e0e0e",
        webPreferences: {
            // These are Electron's defaults; spelled out because the page loads arbitrary images.
            contextIsolation: true,
            nodeIntegration: false,
            sandbox: true,
        },
    });

    // The viewer is a single page: open external links in the browser and never navigate away.
    win.webContents.setWindowOpenHandler(({ url }) => {
        if (url.startsWith("https:")) shell.openExternal(url);
        return { action: "deny" };
    });
    win.webContents.on("will-navigate", (event) => event.preventDefault());

    // Maximize (which also shows the window) before loading, so the initial fit uses the final window size
    win.maximize();

    // npm runs scripts from the package root; INIT_CWD is the directory `npm start` was invoked from
    const cwd = (process.defaultApp && process.env.INIT_CWD) || process.cwd();
    win.loadFile(path.join(appRoot, "index.html"), {
        query: { image: getImageUrl(process.argv, process.defaultApp, cwd) },
    });
}

app.whenReady().then(() => {
    createWindow();

    // macOS: re-create the window when the dock icon is clicked and no windows are open
    app.on("activate", () => {
        if (BrowserWindow.getAllWindows().length === 0) createWindow();
    });
});

app.on("window-all-closed", () => {
    if (process.platform !== "darwin") app.quit();
});
