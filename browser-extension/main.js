/**
 * Created by jonas on 12.07.2015.
 */

var mammi = chrome.contextMenus.create({
	title:"Open In Image Viewer",
	contexts:["link", "image"],
	onclick:function(info, tab){
		var imageUrl;
		if(!info.srcUrl)
			imageUrl = info.linkUrl
		else
			imageUrl = info.srcUrl
		var url = "https://belaw.github.io/image-viewer/?image=" + encodeURIComponent(imageUrl);
		chrome.tabs.update({url: url});
	}
});