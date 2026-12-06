// ============================================================
// ui/tutorialPage.js — The page tutorial (Help → Tutorial: a page, or
// 🎓 on the start screen): a page (types/page/) that teaches pages by
// doing: each part says what to try on itself (moving around with the
// minimap and the outline, objects where you are, appearing on scroll
// and a scroll stepper (steps and a variable as you scroll, pinned),
// a plot with a slider, a glue that becomes a column on a phone, links
// and buttons, Preview and export). Written in the .gl format, so it is
// also an example of a page (Ctrl+E shows it). Opened in a tab of its
// own, not saved (ui/project.js openPageTutorial: a temporary folder,
// so Export works).
// ============================================================

export const PAGE_TUTORIAL_GL = String.raw`# GluonSlides page tutorial
.project {Page tutorial} type:page glversion:2 width:1200 height:600 grid:20 nextid:300
.style.text {hint} fontSize:24 fontColor:@dark textAlign:left verticalAlign:top
.style.text {h2} fontSize:24 fontColor:@primary textAlign:left verticalAlign:top

.page {Page tutorial} id:1
.element.text id:2 name:top x:60 y:30 width:1080 height:100 fontSize:30 fontColor:@primary textAlign:left verticalAlign:top
	# A page, by doing
.element.text id:3 style:hint x:60 y:150 width:1080 height:150
	A **page** is one long sheet that scrolls, for a write-up, a project page or an interactive post: the same texts, figures, plots and sliders as slides, read from top to bottom instead of click by click. Each part below says what to try, on the page itself. Change anything: this page is not saved.

.element.text id:10 style:h2 x:60 y:340 width:1080 height:70
	## Moving around
.element.text id:11 style:hint x:60 y:420 width:640 height:260
	On the left, the **minimap** shows the whole page small, with a frame on the part you see. **Click or drag on it** to go anywhere. Under it, the **outline** lists the headings (texts starting with ${'`'}#${'`'}): a click goes to one.

	The button on the right goes to the end of the page, by a link to an object named *end* (its **Name** in the panel).
.element.button id:12 shape:pill x:760 y:470 width:360 height:90 link:#end fontSize:26 bg:@primary fontColor:#ffffff
	Go to the end ↓

.element.text id:20 style:h2 x:60 y:740 width:1080 height:70
	## Objects where you are
.element.text id:21 style:hint x:60 y:820 width:1080 height:140
	Scroll down a bit, then add a **Text** or a **Shape** from the toolbar: it goes where you are, not at the top. The page has no fixed height: it ends under its lowest object (the dashed line at the bottom), and grows when you put something lower. There is always room below to keep going.

.element.text id:30 style:h2 x:60 y:1020 width:1080 height:70
	## Appearing as you scroll
.element.text id:31 style:hint x:60 y:1100 width:620 height:200
	Select the box on the right: in the panel, **On the page** is *Appears when scrolled into view* (the ↓ mark on the canvas). In the exported page it fades in when the reader gets to it.
.element.shape id:32 x:740 y:1110 width:380 height:170 radius:20 bg:#dbeafe borderCol:@primary borderWidth:3 step:2
.element.text id:33 x:740 y:1110 width:380 height:170 fontSize:28 fontColor:@primary textAlign:center verticalAlign:center step:2
	I fade in
.element.text id:34 style:hint x:60 y:1380 width:540 height:620
	The band on the right is a **scroll stepper** (Interactive ▾ → Scroll stepper), cut in three steps by its marks. As the reader scrolls through it, the steps go by:

	- the three cards take turns (select one: **Appears at step**, **Until step**);
	- its line ${'`'}a: 0 -> 360${'`'} turns the square as you go (its rotation is ${'`'}=a${'`'});
	- it is **pinned**: what it holds stays on screen until the band has gone by.

	Scroll the canvas: the square turns here too. Then look at it in **▶ Preview**.
.element.stepper id:35 x:640 y:1380 width:500 height:1500 steps:3 pin:yes
	a: 0 -> 360
.element.text id:36 x:680 y:1400 width:420 height:180 fontSize:34 fontColor:@primary bg:#dbeafe textAlign:center verticalAlign:center until:1
	Step 1: one
.element.text id:37 x:680 y:1400 width:420 height:180 fontSize:34 fontColor:#92400e bg:#fef3c7 textAlign:center verticalAlign:center step:2 until:2
	Step 2: two
.element.text id:38 x:680 y:1400 width:420 height:180 fontSize:34 fontColor:#166534 bg:#dcfce7 textAlign:center verticalAlign:center step:3
	Step 3: three
.element.shape id:39 x:810 y:1640 width:160 height:160 radius:16 bg:@accent rotate:"=a"

.element.text id:40 style:h2 x:60 y:2900 width:1080 height:70
	## Interactive, here and exported
.element.plot id:41 x:60 y:2990 width:640 height:400 lang:python xmin:-4 xmax:4 ymin:-1.5 ymax:1.5 legend:no fontSize:22
	.curve color:@primary width:4
	y = sin(k*x)
.element.slider id:42 x:60 y:3410 width:640 height:70 var:k min:0.5 max:4 step:0.1 value:1 label:"$k$" format:%.1f fontSize:26
.element.text id:43 style:hint x:740 y:2990 width:400 height:420
	**Drag the slider**: the curve follows, now $k = .k[%.1f]$, and so it will on the exported page.

	**Plots ▾** and **Interactive ▾** in the toolbar add plots, sliders, checkboxes, choices and animations, as on slides.

.element.text id:50 style:h2 x:60 y:3540 width:1080 height:70
	## Side by side, a column on a phone
.element.glue id:51 name:cards x:60 y:3630 width:1080 height:220 dir:right pack:spread fit:none
.element.shape id:52 on:cards x:60 y:3630 width:320 height:220 radius:20 bg:#dbeafe borderCol:@primary borderWidth:3
.element.shape id:53 on:cards x:440 y:3630 width:320 height:220 radius:20 bg:#fef3c7 borderCol:@accent borderWidth:3
.element.shape id:54 on:cards x:820 y:3630 width:320 height:220 radius:20 bg:#dcfce7 borderCol:#16a34a borderWidth:3
.element.text id:55 style:hint x:60 y:3880 width:1080 height:200
	The three cards hang from a **glue** going across (the dashed box). On a phone the exported page is laid out again so it stays readable: objects side by side go one under the other, this row becomes a column, texts take the whole width. Open **▶ Preview** (or F5) and pick **Phone** in its bar.

	Select the glue (click its empty part): **On a phone** can keep it as it is instead. With nothing selected, the page's own **On a phone** can keep the whole page as it is, scaled down.

.element.text id:60 style:h2 x:60 y:4140 width:1080 height:70
	## Links and buttons
.element.text id:61 style:hint x:60 y:4220 width:1080 height:200
	Any object can link somewhere: select it and fill **Link to** in the panel (another file, ${'`'}method.gl${'`'}; an object in it, ${'`'}method.gl#results${'`'}; one here, ${'`'}#end${'`'}; an address). In a text, write a link as in Markdown: [back to the top](#top). On the canvas, the 🔗 mark follows it; Alt+click follows a link in a text.

	A **button** (Interactive ▾) is a label on a shape that follows its link when clicked. Right-click an object → **Copy link to this object**, then paste it anywhere: as a button or a text.

.element.text id:70 style:h2 x:60 y:4480 width:1080 height:70
	## Preview and export
.element.text id:71 style:hint x:60 y:4560 width:1080 height:180
	**▶ Preview** (F5) shows the page as exported, without writing anything, at full, tablet or phone width; Esc comes back. **HTML** (bottom left) exports it: **one file** with every page it links to (to send), or **a folder of files** (to put online). **PDF** prints it as one long page.

	To tie pages together with a menu, make a **site** (Help → Tutorial: a site).

.element.text id:80 name:end style:h2 x:60 y:4800 width:1080 height:70
	## The end
.element.button id:81 shape:pill x:60 y:4890 width:360 height:90 link:#top fontSize:26 bg:@primary fontColor:#ffffff
	Back to the top ↑
`;
