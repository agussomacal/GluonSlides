// ============================================================
// ui/tutorial.js — The tutorial presentation (Help → Tutorial
// presentation, or 🎓 on the start screen): a project of a few slides
// that teaches by doing — each slide says what to try on itself. It is
// written in the .gl format, so it is also an example of it (Ctrl+E
// shows it). It opens in a tab of its own and is not saved anywhere; in
// the app it gets a temporary folder with a sample CSV (runs.csv), which
// the "Try it" slide names (SAMPLE_FOLDER, filled in by ui/project.js) so
// it can be dropped on the slide.
// ============================================================

export const TUTORIAL_GL = String.raw`# GluonSlides tutorial
.project {GluonSlides tutorial} glversion:2 width:1920 height:1080 grid:20 nextid:200
.style.text {title} fontSize:64 fontColor:@primary textAlign:left verticalAlign:center
.style.text {hint} fontSize:30 fontColor:@muted textAlign:left verticalAlign:top

.define {badge} width:400 height:160
	.element.shape name:frame x:0 y:0 width:400 height:160 radius:24 bg:#dbeafe borderCol:@primary borderWidth:3
	.element.text name:label x:0 y:0 width:400 height:160 fontSize:44 textAlign:center verticalAlign:center
		Badge

.master {Tutorial} id:1
.element.shape id:2 x:0 y:1040 width:1920 height:40 bg:@light
.element.text id:3 x:1500 y:1040 width:380 height:40 fontSize:22 fontColor:@muted textAlign:right verticalAlign:center
	\slidenumber / \totalslides
.element.text id:4 x:40 y:1040 width:1000 height:40 fontSize:22 fontColor:@muted textAlign:left verticalAlign:center
	\presentationtitle · \slidetitle

.slide {Welcome} id:10 master:none
.element.text id:11 x:160 y:300 width:1600 height:160 fontSize:96 fontColor:@primary textAlign:center verticalAlign:center
	Welcome to **GluonSlides**
.element.text id:12 x:260 y:500 width:1400 height:260 fontSize:36 fontColor:@dark textAlign:center verticalAlign:top
	Each slide of this tutorial says what to try, on the slide itself.
	Change anything: this presentation is not saved.

	Next slide: **↓**, or click it in the list on the left.

.slide {Text} id:20
.element.text id:21 style:title x:100 y:60 width:1700 height:120
	Text: Markdown, math and LaTeX
.element.text id:22 x:100 y:220 width:1100 height:560 fontSize:36 textAlign:left verticalAlign:top bg:@light
	**Double-click this text** to write in it. Click outside (or Esc) when done.

	- Markdown: **bold**, *italic*, lists
	- Math: $e^{i\pi} + 1 = 0$ and $$\int_0^1 x^2\,dx = \tfrac13$$
	- LaTeX commands: \textcolor{@accent}{coloured}, \highlight{yellow}{marked}, \underline{underlined}
.element.text id:23 style:hint x:1260 y:220 width:560 height:600
	While writing, **double-click a word** (or select some): a small bar offers bold, italic, colours and highlights.

	Typing \ suggests commands; your own macros go in *Edit LaTeX Macros…* (bottom left).

.slide {Objects} id:30
.element.text id:31 style:title x:100 y:60 width:1700 height:120
	Shapes, lines and connectors
.element.group id:37 x:200 y:380 width:360 height:200 frameWidth:360 frameHeight:200
	.element.shape id:32 name:Data x:0 y:0 width:360 height:200 bg:#dbeafe borderCol:@primary borderWidth:3 radius:20
	.element.text id:33 x:0 y:0 width:360 height:200 fontSize:40 textAlign:center verticalAlign:center
		Data
.element.group id:38 x:1000 y:300 width:380 height:240 frameWidth:380 frameHeight:240
	.element.shape id:34 name:Model kind:ellipse x:0 y:0 width:380 height:240 bg:#fef3c7 borderCol:@accent borderWidth:3
	.element.text id:39 x:0 y:0 width:380 height:240 fontSize:40 textAlign:center verticalAlign:center
		Model
.element.path id:35 from:{Data}@right to:{Model}@left route:curved end:arrow stroke:@dark strokeWidth:5 x:560 y:420 width:440 height:60
	0 1
	1 0
.element.text id:36 style:hint x:200 y:680 width:1500 height:300
	**Drag the shapes**: the arrow follows them. The round handle above a selected object turns it.
	Draw lines and arrows from **Lines & curves**: start or end one on a shape and it attaches.
	Select several (drag a box around them), then **Ctrl+G** groups them; the panel on the right aligns them.

.slide {Builds} id:40
.notes
	Speaker notes go here: with nothing selected, the panel on the right shows them.
	The presenter view (🗒 in the toolbar) shows them with the next slide and a timer.
.element.text id:41 style:title x:100 y:60 width:1700 height:120
	Builds: one thing at a time
.element.text id:42 x:100 y:240 width:1100 height:90 fontSize:40 textAlign:left
	First this,
.element.text id:43 step:2 x:100 y:340 width:1100 height:90 fontSize:40 textAlign:left
	then this, on the first click,
.element.text id:44 step:3 x:100 y:440 width:1100 height:90 fontSize:40 textAlign:left fontColor:@primary
	and this on the second.
.element.text id:45 step:2 until:2 x:1300 y:300 width:500 height:200 fontSize:36 textAlign:center verticalAlign:center bg:#fee2e2
	Only at step 2
.element.text id:46 style:hint x:100 y:640 width:1700 height:360
	Select a text: **Appears at step** in the panel sets its click; **Disappears after step** removes it again (the red box).
	**Steps** in the toolbar shows the slide at one step. Press **▶ Present** (top right) and click through; Esc comes back.

.slide {Columns and tables} id:50
.element.text id:51 style:title x:100 y:60 width:1700 height:120
	Columns and tables
.element.columns id:52 x:100 y:220 width:1720 height:300 fontSize:32 gap:60 divider:line
	.column width:50
	Text in **columns**: double-click one to edit it, **Tab** goes to the next. Drag the divider to change the widths.
	.column width:50
	They come from the **▾** next to **Text** in the toolbar, with tables (drawn, from a CSV file, or pasted from a spreadsheet).
.element.table id:53 x:100 y:580 width:1100 height:300 fontSize:30 header:yes borders:horizontal stripes:yes
	| Method | Steps | Error |
	| Gradient | 120 | 0.012 |
	| Natural gradient | 35 | 0.004 |
.element.text id:54 style:hint x:1260 y:580 width:560 height:400
	Click a cell, then style its row or column in the panel. Double-click to edit. **Drop a CSV** on the window: it asks for a table, a plot or a choice, linked to the file.

.slide {Interactive} id:100
.element.text id:101 style:title x:100 y:60 width:1700 height:120
	Plots that move: $\mu = .mu[%.1f]$, $\sigma = .sigma[%.1f]$
.element.plot id:102 x:80 y:190 width:1100 height:640 lang:python xmin:-6 xmax:6 ymin:0 ymax:0.85 xlabel:"$x$" fontSize:26
	.hist samples:2000 bins:48 density:yes from:-6 to:6 color:@muted opacity:0.35 label:"2000 samples"
	y = normal(mu, sigma)
	.curve color:@primary width:5 label:"$\mathcal{N}(\mu, \sigma^2)$"
	y = exp(-(x - mu)**2 / (2*sigma**2)) / sqrt(2*pi*sigma**2)
	.vline x:mu color:@primary label:"μ"
	.curve color:@muted dash:dashed label:"$\mathcal{N}(0, 1)$" lang:latex
	\frac{1}{\sqrt{2\pi}} e^{-x^2/2}
.element.slider id:103 x:120 y:870 width:520 height:70 var:mu min:-3 max:3 step:0.1 value:0 label:"$\mu$" format:%.1f fontSize:30
.element.slider id:104 x:680 y:870 width:520 height:70 var:sigma min:0.5 max:3 step:0.1 value:1 label:"$\sigma$" format:%.1f fontSize:30
.element.text id:105 style:hint x:1260 y:200 width:580 height:760
	**Click a slider, then drag it**: the curve and the numbers in the title follow, here, while presenting and in the exported HTML. (A first click selects it; **Shift**+drag moves it.)

	Select the plot: its layers (a histogram of samples, curves, a line at μ) are in the panel, in **Python** or **LaTeX**; **＋ Layer** adds areas, data, bars, heatmaps… ${'`'}.name${'`'} shows a variable in any text (typing a dot after a space lists them).

	Values can also come from your results: *Project settings → Variables* links a JSON or CSV file your script writes.

	**Plots ▾** in the toolbar adds plots; **Interactive ▾** sliders, checkboxes, number and text boxes, choices and animations. A CSV of results dropped on the slide becomes a plot, with a choice to pick the column or the run while presenting.

.slide {Your data} id:110
.element.text id:111 style:title x:100 y:60 width:1700 height:120
	Your data, straight in
.element.plot id:112 x:80 y:190 width:1080 height:660 lang:python xlabel:step ylabel:loss legend:no fontSize:26
	.line group:run colors:runcol show:"=runcol.shown" width:4
	run, step, loss
	adam, 1, 0.755
	adam, 2, 0.547
	adam, 3, 0.400
	adam, 4, 0.297
	adam, 5, 0.224
	adam, 6, 0.172
	adam, 7, 0.136
	adam, 8, 0.111
	adam, 9, 0.093
	adam, 10, 0.080
	sgd, 1, 1.083
	sgd, 2, 0.939
	sgd, 3, 0.815
	sgd, 4, 0.709
	sgd, 5, 0.617
	sgd, 6, 0.538
	sgd, 7, 0.470
	sgd, 8, 0.411
	sgd, 9, 0.361
	sgd, 10, 0.318
	ngd, 1, 0.596
	ngd, 2, 0.381
	ngd, 3, 0.251
	ngd, 4, 0.172
	ngd, 5, 0.124
	ngd, 6, 0.095
	ngd, 7, 0.077
	ngd, 8, 0.066
	ngd, 9, 0.060
	ngd, 10, 0.056
.element.colorkey id:113 var:runcol keys:"adam, sgd, ngd" label:Runs x:1200 y:200 width:300 height:200 fontSize:30
.element.text id:114 style:hint x:1200 y:430 width:640 height:580
	**Drop a CSV of results** on a slide: it asks for a table, a plot (one line per column, or one per run, like here) or a choice. It stays linked: rerun your script and the slide follows.

	The legend is a **colour key**: click it, then click a run to hide it. Each run keeps its colour in every plot.

	**Next slide:** try it with a file.

.slide {Try it: drop a file} id:115
.element.text id:116 style:title x:100 y:60 width:1700 height:120
	Try it: drop a CSV file here
.element.text id:117 style:hint x:100 y:220 width:1600 height:400
	Drag a **CSV** file onto this slide and see what it can become: a table, a plot, a choice.

	No file at hand? The tutorial made one for you, **runs.csv** (the losses of three runs), in:

	SAMPLE_FOLDER

	Open that folder in your file manager and drag the file here.

.slide {Things that follow} id:120
.element.text id:121 style:title x:100 y:60 width:1700 height:120
	Things that follow a variable
.element.shape id:124 name:Mover x:"=150 + 650*t" y:260 width:240 height:160 radius:20 bg:"=cmap(t, 0, 1, 'viridis')" visible:"=show_box"
.element.shape id:125 name:Target x:900 y:560 width:240 height:160 radius:20 bg:@light borderCol:@primary borderWidth:3
.element.path id:126 from:{Mover}@auto to:{Target}@left route:curved end:arrow stroke:@dark strokeWidth:5 x:390 y:340 width:510 height:300
	0 0
	1 1
.element.slider id:122 x:120 y:880 width:620 height:70 var:t min:0 max:1 step:0.01 value:0.3 label:"$t$" format:%.2f fontSize:30
.element.checkbox id:123 x:800 y:880 width:420 height:70 var:show_box value:yes label:"Show the box" fontSize:30
.element.text id:127 style:hint x:1300 y:200 width:540 height:800
	**Click the slider, then drag it**: the box moves and changes colour (${'`'}x:"=150 + 650*t"${'`'}, ${'`'}bg:"=cmap(t, 0, 1)"${'`'}), and the arrow follows it. Untick the checkbox: the box hides, and its arrow.

	**Right-click any object → Follow a variable…** to make one of its settings follow a variable: position, size, opacity, colour, visibility.

	An **animation** (*Interactive ▾*) moves variables by itself while presenting.

.slide {Pictures} id:60
.element.text id:61 style:title x:100 y:60 width:1700 height:120
	Pictures
.element.figure id:62 x:100 y:220 width:900 height:600 borderCol:@muted borderWidth:2 borderStyle:dashed
.element.text id:63 style:hint x:1080 y:220 width:740 height:700
	**Drop an image** (or a PDF figure) from your files onto the dashed box, or click it to choose one.

	A screenshot? **Ctrl+V** pastes it as a picture.

	Pictures are copied into the project's figures/ folder and follow the original file: rerun the script that made a plot and the slide updates.

	A picture of an equation: right-click → *Convert to LaTeX*.

.slide {Every slide} id:70
.element.text id:71 style:title x:100 y:60 width:1700 height:120
	Master slides and fields
.element.text id:72 x:100 y:240 width:1700 height:560 fontSize:34 textAlign:left verticalAlign:top
	The bar at the bottom, with the slide number, is on a **master slide**: every slide shows it. With nothing selected, the panel on the right has **Master slide → ✎ Edit**.

	The number is a **field**: a command replaced by its value, here \slidenumber of \totalslides (**double-click this paragraph** to see the commands). Others give the slide's title, its section, the presentation's title, the author, the date, a table of contents. **Fields** in the toolbar adds them where they usually go; typing \ in a text lists them.

	The slides here are grouped in a **section**: see the slide's panel.

.slide {Layouts} id:130 layout:text-figure split:45
.element.text id:131 style:title x:100 y:60 width:1700 height:120
	Layouts: objects that place themselves
.element.text id:132 on:text fontSize:32 textAlign:left verticalAlign:top
	This slide uses a **layout**, *Text, figure on the right*: two **glues** (the faint dashed boxes) place what hangs from them, so nothing here has a position of its own.
.element.text id:133 on:text fontSize:28 fontColor:@muted textAlign:left verticalAlign:top
	- **Drag this text** under the plot: it hangs there. Dropped outside both glues it is free again (the note brings it back).
	- With nothing selected, the panel on the right shows the **layouts**: pick another, or change *split* to widen the text.
	- **＋ Text** in the toolbar adds a text just under the selected one.
.element.plot id:134 on:figure ratio:1.3 lang:python xmin:0 xmax:6.3 ymin:-1.2 ymax:1.2 legend:no fontSize:24
	.curve color:@primary width:5
	y = sin(x)

.slide {Your own glue} id:140
.element.text id:141 style:title x:100 y:60 width:1700 height:120
	Glue: a box that arranges what hangs from it
.element.glue id:142 name:row x:100 y:240 width:1720 height:320 dir:right pack:spread fit:none
.element.shape id:143 on:row width:320 height:220 radius:24 bg:#dbeafe borderCol:@primary borderWidth:3
.element.shape id:144 on:row width:220 height:220 kind:ellipse bg:#fef3c7 borderCol:@accent borderWidth:3
.element.shape id:145 on:row width:420 height:160 radius:8 bg:#dcfce7 borderCol:#16a34a borderWidth:3
.element.text id:146 style:hint x:100 y:620 width:1720 height:380
	The dashed box is a **glue** (it shows only while editing): its three shapes hang from it, side by side, spread out. Layouts are made of glues like this one.

	- **Drag a shape between two others**: the order changes. Drag it out of the box: it is free.
	- **Click an empty part of the box** to select the glue: in its panel, *Along it* (spread, centred…), *Align across*, the *Gap*, and *Objects' size* (their own, or constrained to the glue).
	- **Right-click a shape**: *Hang from …* / *Free it*. Draw your own glues from **Glue** in the toolbar: a column or a row.

.slide {References} id:150
.element.text id:151 style:title x:100 y:60 width:1700 height:120
	References: citations and a bibliography
.element.text id:152 x:100 y:230 width:1100 height:230 fontSize:34 textAlign:left verticalAlign:top
	Gradient descent goes back to Cauchy \cite{cauchy1847}; natural gradients to Amari \cite{amari1998}, and the Adam optimiser to \citet{kingma2015}.
.element.text id:153 x:100 y:500 width:1100 height:460 fontSize:24 textAlign:left verticalAlign:top bg:@light
	\printbibliography
.element.text id:154 style:hint x:1260 y:230 width:580 height:760
	**📚 Bibliography (.bib)** (bottom left) holds the BibTeX entries: paste them from Zotero, Google Scholar, a journal… In a project they are saved as bibliography.bib, next to the .gl file.

	In a text, typing ${'`'}\cite{${'`'} lists the entries. The grey box holds the command that lists what the slides cite (double-click it to see it); a long list continues on the next slides by itself.

	Numbered or author–year: the selector next to the Bibliography button.

.slide {Reusable pieces} id:160
.element.text id:161 style:title x:100 y:60 width:1700 height:120
	Reusable pieces and libraries
.macro.badge id:162 x:100 y:230 width:400 height:160
.macro.badge id:163 x:560 y:230 width:400 height:160
	::label
		Mine
	::frame bg:#fef3c7 borderCol:@accent
.element.text id:164 style:hint x:100 y:440 width:1720 height:560
	The two badges are **instances of a macro**: select one, and *Edit definition (all instances)* in its panel changes both; **double-click** one to change it alone (the yellow one has its own colour and text). **Make Macro** in the panel turns any selection into a macro, and **Macros ▾** in the toolbar inserts more.

	Macros, drawings and layouts live in **libraries**: .gl files that the project imports, shared by its slides.

	- **macros.gl**: the macros you make.
	- **drawings.gl**: big drawings (long freehand strokes, imported logos and outlines): each slide keeps a one-line instance, so the slides stay short to read.
	- **layouts.gl**: the project's own layouts; *My layouts* holds yours for every project.

	**🗂 Project files → Libraries** (bottom left) opens them, as text.

.section {The file underneath}

.slide {The .gl file} id:80
.element.text id:81 style:title x:100 y:60 width:1700 height:120
	Everything is text: the .gl file
.element.text id:82 x:100 y:240 width:1700 height:440 fontSize:34 textAlign:left verticalAlign:top
	A project is one readable text file, saved as you work. Press **Ctrl+E** (or right-click an object → *Go to Gluon file*) to see it next to the slide: change a number there and the slide follows; move the object and the text follows.

	It works well with git, can be written by a script, and is described in Help → *Gluon format reference*.
.element.text id:83 x:100 y:720 width:1700 height:200 fontSize:28 fontFamily:monospace textAlign:left verticalAlign:top bg:@light
	.element.text id:22 x:100 y:220 width:1100 height:560 fontSize:36
	&nbsp;&nbsp;&nbsp;&nbsp;\*\*Double-click this text\*\* to write in it.

.slide {Next steps} id:90
.element.text id:91 style:title x:100 y:60 width:1700 height:120
	What next
.element.text id:92 x:100 y:240 width:1700 height:700 fontSize:34 textAlign:left verticalAlign:top
	- **Start a project**: Back to Home (bottom left) → *Create New Project*, or **📊 Example: results that update** for a project whose slides follow a script's results.
	- **Your files**: 🗂 *Project files* (bottom left) shows the figures and data of a project, what uses each, and cleans up the rest.
	- **Bring a talk you have**: *Import Talk* takes Beamer, Slidev, PowerPoint and PDF, best with the compiled PDF next to it.
	- **Share it**: HTML and PDF export, bottom left.
	- **Make it yours**: *Project settings* for fonts, theme colours and styles.
	- **Help (?)**, top right: the quick tour again, and the keyboard shortcuts (Ctrl+/), which you can change.
`;

// the tutorial's bibliography (the References slide)
export const TUTORIAL_BIB = `@article{cauchy1847,
  author = {Cauchy, Augustin-Louis},
  title = {Méthode générale pour la résolution des systèmes d'équations simultanées},
  journal = {Comptes rendus de l'Académie des sciences},
  volume = {25},
  pages = {536--538},
  year = {1847}
}

@article{amari1998,
  author = {Amari, Shun-ichi},
  title = {Natural Gradient Works Efficiently in Learning},
  journal = {Neural Computation},
  volume = {10},
  number = {2},
  pages = {251--276},
  year = {1998}
}

@inproceedings{kingma2015,
  author = {Kingma, Diederik P. and Ba, Jimmy},
  title = {Adam: A Method for Stochastic Optimization},
  booktitle = {International Conference on Learning Representations},
  year = {2015}
}
`;

// a sample of results in long format (run, step, loss), for the "Try it" slide
export const TUTORIAL_SAMPLE = `run,step,loss
${['adam', 'sgd', 'ngd'].map((r, k) => Array.from({ length: 15 }, (_, i) => `${r},${i + 1},${((1 + k * 0.2) * Math.exp(-(0.35 - k * 0.1) * (i + 1)) + 0.05).toFixed(4)}`).join('\n')).join('\n')}
`;
