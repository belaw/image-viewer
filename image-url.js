const path = require('path');
const url = require('url');

/**
 * Returns the image given on the command line as a properly escaped file:// URL, or '' if none.
 *
 * @param {string[]} argv process.argv
 * @param {boolean} defaultApp process.defaultApp: true when launched via the electron CLI (`electron . <image>`),
 *                             where argv[1] is the app path and the image is argv[2]
 * @param {string} cwd directory to resolve relative paths against
 */
function getImageUrl(argv, defaultApp, cwd) {
    const imageArg = argv[defaultApp ? 2 : 1];
    if (!imageArg)
        return '';
    return url.pathToFileURL(path.resolve(cwd, imageArg)).href;
}

module.exports = {getImageUrl};
