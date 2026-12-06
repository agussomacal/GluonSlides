// ============================================================
// ui/tutorialSite.js — The site tutorial (Help → Tutorial: a site, or
// 🎓 on the start screen): a small site (types/site/) whose pages teach
// sites by doing: the site's cards (open, drag, groups, new pages), its
// menu (tabs on top, a list on the side, none), links between its files,
// ▶ Preview and the exports. A site is made of files, so these are
// written in a temporary folder and site.gl opened from there
// (ui/project.js openSiteTutorial); nothing else is kept.
// ============================================================

const page = (title, nextid, body) => String.raw`.project {${title}} type:page glversion:2 width:1200 height:600 nextid:${nextid}
.style.text {hint} fontSize:24 fontColor:@dark textAlign:left verticalAlign:top
.page {${title}} id:1
.element.text id:2 x:60 y:40 width:1080 height:90 fontSize:28 fontColor:@primary textAlign:left verticalAlign:top
	# ${title}
${body}`;

export const SITE_TUTORIAL_FILES = {
    'site.gl': String.raw`.project {Site tutorial} type:site
.home {index.gl} title:"Start here"
.section {Pages}
.entry {menu.gl} title:"The menu"
.entry {preview.gl} title:"Preview and export"
.entry {talk.gl} title:"A talk"
`,

    'index.gl': page('Start here', 40, String.raw`.element.text id:3 style:hint x:60 y:150 width:1080 height:420
	A **site** ties pages (and talks) together: one export of them all, with a menu on every page. The site itself is a short list, **site.gl**; each page stays a file of its own, which opens, edits and exports alone.

	You opened this page from the site's tab, where its files are **cards**:

	- **Double-click** a card to open it in a tab (as you just did); the site's tab is still there, at the top.
	- **Drag** a card to change the order; dropped under a group's heading, a page joins the group.
	- **Right-click** a card: Open, Make it the home page, Move to a group, Copy link, Remove from the site (the file stays).
	- **＋ New page** and **＋ New talk** make a file next to site.gl; **Add existing…** picks one; **＋ Group** adds a group.
.element.text id:4 style:hint x:60 y:600 width:1080 height:120
	Next, open **The menu** from the site's tab, or follow this link: [the menu](menu.gl). Links between the files of the site work in the editor, in ▶ Preview and in the exports.
.element.button id:5 shape:pill x:60 y:740 width:360 height:90 link:menu.gl fontSize:26 bg:@primary fontColor:#ffffff
	The menu →
`),

    'menu.gl': page('The menu', 40, String.raw`.element.text id:3 style:hint x:60 y:150 width:1080 height:420
	Every exported page of the site gets a menu. In the site's tab, with no card selected, the panel sets where it goes:

	- **Tabs on top** (the default): each page is a tab; a **group** of two or more pages is a tab with a dropdown (here: *Pages*); a group of one page is a tab with the group's name. On a phone the tabs fold under ☰.
	- **A list on the side**: groups as headings, with *previous* and *next* under each page, for pages read in order (a course, a report).
	- **None**: no menu; link the pages yourself, with links and buttons.

	Talks (slides) in a site get a small corner link back to the home page instead.
.element.text id:4 style:hint x:60 y:600 width:1080 height:100
	Try each one, and look at the result with **▶ Preview** in the site's tab. Then open [Preview and export](preview.gl).
.element.button id:5 shape:pill x:60 y:720 width:420 height:90 link:preview.gl fontSize:26 bg:@primary fontColor:#ffffff
	Preview and export →
`),

    'preview.gl': page('Preview and export', 40, String.raw`.element.text id:3 style:hint x:60 y:150 width:1080 height:380
	**▶ Preview** (F5), in the site's tab or a page's, shows the site as exported without writing anything, unsaved changes included: the menu works, links go from page to page, a talk opens full screen (Esc comes back). The bar on top switches between full, tablet and phone width; on a phone each page is laid out again to stay readable.

	**HTML** (bottom left, in the site's tab) exports the whole site:

	- **One file**: site.html, holding every page and talk, to send to someone.
	- **A folder of files**: a folder next to site.gl (site_html) with every page as its own .html, the home page as index.html, links between them rewritten: upload it as it is to put the site online.
.element.text id:4 style:hint x:60 y:560 width:1080 height:100
	A site has no PDF: its pages and talks each have theirs. To give all the pages one look, have them import the same theme library. The last card is a talk: [open it](talk.gl).
.element.button id:5 shape:pill x:60 y:680 width:360 height:90 link:talk.gl fontSize:26 bg:@primary fontColor:#ffffff
	A talk →
`),

    'talk.gl': String.raw`.project {A talk} glversion:2 width:1920 height:1080 nextid:20
.slide {A talk in a site} id:1
.element.text id:2 x:160 y:200 width:1600 height:160 fontSize:80 fontColor:@primary textAlign:center verticalAlign:center
	A talk in a site
.element.text id:3 x:260 y:420 width:1400 height:400 fontSize:36 textAlign:center verticalAlign:top
	Slides are files of a site too: **＋ New talk** in the site's tab makes one.

	Exported with the site, it opens full screen, with a corner link back to the home page.
.slide {Back} id:10
.element.text id:11 x:160 y:300 width:1600 height:200 fontSize:56 textAlign:center verticalAlign:center
	That's all: go back to the site's tab and press **▶ Preview**.
.element.button id:12 shape:pill x:760 y:600 width:400 height:110 link:index.gl fontSize:36 bg:@primary fontColor:#ffffff
	Start here
`,
};
