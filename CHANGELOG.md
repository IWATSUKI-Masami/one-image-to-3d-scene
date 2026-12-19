# Changelog

All notable changes to this project. Versions up to v1.18.1 were developed in the predecessor (private) repository.


## Unreleased

First version of the public repository. Changes since v1.18.1, the last version of the private predecessor (the history of the private versions follows below, oldest first).

### Added

AI providers and services:

- **OpenAI as an AI provider** next to Gemini. Object detection/checks and image completion can each use either provider; OpenAI is the default. Providers, API keys, model IDs and Hugging Face Space IDs are set in the new **AI Settings** dialog (an empty Space field means the official Space). Only values that differ from the defaults are stored in the browser, so new defaults take effect.
- **Transparent OpenAI completions**: OpenAI is asked for a transparent background (retried without it if a model rejects it), so OpenAI completion needs no background-removal Space. Completions that are already transparent skip BRIA RMBG.
- **Background-removal choice**: BRIA RMBG 2.0 (`briaai/BRIA-RMBG-2.0`, default; much lighter, a duplicate runs on a T4) or 3.0 (`briaai/BRIA-RMBG-3.0`), each with its own Space ID field. Only used after Gemini completion; the choice is disabled while OpenAI does the completion. A failed removal is shown on the completed card, and completed images are shown on a light checkerboard so that transparency is visible.
- **Hunyuan3D-2.1** (Tencent, Hugging Face Space) as a 3D generator next to TRELLIS.2. Its license does not apply in the EU, the UK and South Korea.

Pipeline (in processing order):

- **Object masks in the photo** (automatic after object detection; **Segment Objects** / **Segment Again** above the photo runs it again): SAM 2.1 (`onnx-community/sam2.1-hiera-small-ONNX`) runs in the browser with transformers.js (WebGPU or WebAssembly, no key or token) and segments the visible pixels of each detected object, prompted with its box. The masks are shown over the photo (**Masks** checkbox), saved with the project, used for each object's depth (Eq. (4)) instead of the completed image's alpha (which needed a successful AKAZE match), and let the completion draw and lock only the object's pixels. A completion started while the photo is still being segmented waits for the masks.
- **Editable annotations** (pencil icon on the extracted cards; **EN / 日本語** toggle): the label and description of each object can be edited before completion, in English or Japanese. The description is now also part of the completion prompt for objects (it was used only for people) and of the hidden-extent estimate, so the user can correct a wrong guess about the hidden parts — e.g. the VLM described an L-shaped desk as rectangular, and the completion drew a rectangular desk that a seated person then intersected, and an open laptop seen from the back of its screen was described as "closed" and became a box in 3D; both were generated correctly after editing. Japanese annotations are translated by the VLM (text-only call); an edit in Japanese is translated into English for the prompts. A new name also renames the completed images and 3D models made from that object (keeping "(Completed)"), and completed images or 3D models that share a name are numbered, oldest first (e.g. "open silver laptop 1 (Completed)", "open silver laptop 2 (Completed)"), so a regenerated model can be told apart from the old one.
- **Layout-preserving completion**: the visible part keeps a known box through completion, so its place in the completed image is known without feature matching (this is what places the partly visible chairs of the sample correctly).
  - The VLM estimates from the whole photo how far each object extends beyond its box on each side (replacing the crop-only canvas estimate); the estimate is enlarged, because extra room stays white while too little makes the model squash the object.
  - The crop is placed on a canvas of the image model's output size (OpenAI 1024×1024 / 1536×1024 / 1024×1536, or the nearest Gemini aspect ratio) with room for the hidden parts. With photo masks, only the object's pixels are drawn and an OpenAI edit mask locks them.
  - The whole photo with the object marked by a red box is given as a second, reference-only image (appearance, viewpoint and where the hidden parts go; e.g. a chair seen only as one post takes the style and orientation of the chairs in the photo).
  - The visible part is searched for near its box by correlation (shifts up to 12% of the box size, scales 0.9–1.1): image models often keep it but move it slightly, which made thin, dark parts such as a chair post fail an exact comparison.
  - Every completion — also in batch completion — is checked for cut-off parts and unnatural proportions (e.g. shortened legs) and retried on a larger canvas; one whose visible part moved is retried on the same canvas. The best of up to three attempts is used, and AKAZE matching remains the fallback.
  - The card caption shows how the visible part was located (kept / matched / not found) and the number of attempts; hovering shows each attempt's check result and placement score. The record is saved with the project.
  - **Attempts** (next to **Complete**): **Up to 3** (default) or **1 (fewest credits)** — one image generation per object without the check and the retries, for users who adjust the placement by hand. The README has a section on API usage and how to keep it low.
- **More natural faces of people**: the **Face** completion option (next to **Complete** and on the Image Completion card): **Calm** (default; a sharp face with a relaxed, closed-mouth expression, since open mouths and teeth look uncanny in 3D), **Redraw** (a sharp face keeping the expression), **Mannequin** (a smooth face without painted features) or **As in photo**. Before, a blurred face was copied as it was. People are also generated at a higher resolution (TRELLIS.2: resolution 1536 and texture 4096 instead of 1024 and 2048; Hunyuan3D-2.1: octree resolution 384 instead of 256), which takes longer and uses more ZeroGPU quota.
- **Completion caption** on each completed card: provider, face style (people) and how the visible part was located (e.g. "OpenAI · Face: Calm · Part: kept"), saved with the project.
- **Front alignment of 3D models**: image-to-3D generators do not always keep the viewpoint of the completed image (a chair seen obliquely came back facing another way, so its visible-part box landed on the wrong side). Each model is rendered around the vertical axis (every 10°, refined in 2° steps) and compared with its completed image (silhouette IoU, aspect ratio, brightness correlation); the best angle turns the model in the card viewer and the scene. With perspective, models are also turned by the view angle (objects away from the image center), so they face the camera as in the photo (the two people of the sample turn towards each other). Turning a model around (more than 90°) needs a clearly better match (score gain ≥ 0.05) than the best forward-facing angle, because desks, laptops and mugs look almost the same from the front and the back and were otherwise often turned around. It runs automatically, also for models of older projects, is skipped when the match is poor, and can be turned off with the **Align** checkbox. Alignments computed by an older version of the method are recomputed when a project is loaded. On renderings with known rotations, a chair was recovered within 3° and a cup within about 12°.
- **Check Models** (3D Models tab, optional): a vision model compares each selected 3D model, rendered from the front, obliquely and from above, with its object in the photo and its completed image. When a wrong annotation made the model a different kind of object or state (e.g. an open laptop described as "closed" and generated as a box), the corrected annotation is added to the Extracted tab as a new, unchecked card marked "AI suggestion"; the user decides whether to complete it and generate it again. The result is shown on the model card and saved with the project. The model also sees the object alone (its SAM mask, the rest of its box faded), and is told that other objects in the box are not the one to check: in a first trial it took the office chair behind a laptop for the object and proposed a chair.
- **Perspective placement** in the 3D scene (**Perspective** checkbox, on by default). The point cloud, PC Boxes and models are back-projected through a pinhole camera (assumed 60° horizontal field of view), and the depth map is read as disparity (inverse depth), as Depth Anything V2 outputs it. The **Depth** slider then sets the far/near distance ratio of the scene (default 1.5). Near objects such as cups keep a realistic size relative to people, and the scene starts from the photo's camera, fitted to the canvas. Unchecking it reproduces the paper's placement.
- **Stray-fragment removal**: small fragments far from a model's main body are removed when the model is loaded, so they no longer stretch its bounding box or shrink it in the scene (e.g. a Hunyuan3D-2.1 cup had 14 fragments, 0.1% of its surface, that made its box about 4 times as tall). Nearby separate parts (a saucer, petals) are kept.

User interface and documentation:

- PNG download button on the Depth Map card.
- The info panel at the bottom left of the 3D scene can be hidden (×) and shown again (i).
- Projects keep which cards are checked in each tab, so that a 3D scene loads with only the models that were checked (before, every 3D model was checked after loading, e.g. both an old and a regenerated laptop).
- The names shown when hovering over the boxes on the photo are no longer cut off at the photo's edges, and the box under the mouse, with its name, comes to the front of overlapping boxes (the overlay let the mouse through, so this did not work).
- The Processing Times CSV is named after the photo (e.g. `office-desk_processing_times_<date-time>.csv`), like the project and stats files.
- Loading a project shows why it failed (not valid JSON, a scene layout file instead of a project, or another file) instead of a generic message.
- **Delete Scene** closes the 3D scene but keeps the depth map (it deleted the depth map, which then had to be generated again on the Space); **Generate 3D Scene** builds the scene again from it.
- **Hand placements in the 3D scene are kept**: placements set in edit mode survive scene rebuilds (e.g. after changing the depth range) and are saved with the project together with the scene settings and the camera (`sceneLayout`); before, they were lost on a rebuild and when the project was saved. A project with hand placements is named `<photo name>_scene-edited_<date-time>.json`. **Reset** restores the automatic placement of the selected model.
- **Arrange** (**✨ Arrange** in the 3D scene, optional; Claude by default with an Anthropic API key in AI Settings or `VITE_ANTHROPIC_API_KEY` and model `claude-opus-5-5`, or OpenAI / Gemini): The model compares the photo with renderings of the scene from the photo's camera, from above and obliquely from the front left (object names drawn on them) and an object list (photo box, bounding box, rotation, floor height, and a **photo match** per object: the model's visible part rendered from the photo's camera, occlusions by other models included, compared with its SAM 2.1 mask — IoU, area ratio and centroid offset), then changes the placements with a tool — scale, stretch along the model's own axes (e.g. a table generated too low), turn, move along the line of sight (keeps the place in the photo), move, set the center, rest on the floor or on another object's top (sliding along the line of sight until it touches, so the object keeps its place in the photo; for contacts visible in the photo, such as a cup on a table), drop straight onto a support (for contacts below the photo's edge, such as table legs), place a chair under a seated person (then turned so that its backrest is behind the person) — and sees new renderings after each round (at most 6 rounds), until objects rest on their supports, people at a table sit close to it (hands on the top where the photo shows it), seated people sit at chair height (also when their chair is not in the scene), and sizes (real-world sizes derived from the people) and orientations match the photo. The floor is the bottom of the lowest model (the bottom of the point cloud is only the lower edge of the photo). The result is a hand placement (saved with the project) and one Undo step; the run can be cancelled. **Photo camera**: update_placements can also set the photo's camera (downward tilt -10..45° and horizontal field of view 30..100°; the scene is built for a level camera with 60°). Every model is re-projected so that it keeps its place, distance and apparent size in the photo, and stays upright; the floor is drawn again at the lowest model, the photo view, photo match and point cloud use the new camera, and the model then fixes the supports. `floor_at` puts the floor at the bottom of a chosen object (e.g. a seated person whose feet are generated) without moving any model, because after a camera change the lowest model is not always on the floor (in the first run Claude had to scale the whole scene about the camera to bring the people's feet to the floor). A call that changes nothing is reported back to the model, and what it sent is kept in the report. **Orientation from the photo**: the object list gives each model's rotation set by the front alignment (`rotation_y_deg_from_photo`), and the prompt asks to keep it unless the photo clearly shows otherwise (in table-talk the models had turned the table square to the camera although the photo, and the front alignment, show it corner-on). Since a request alone did not keep it (Claude still turned the table, saying its far edge looked level), a model turned more than 20° from that orientation now gets a relation warning (people by their facing; elongated furniture such as a table modulo 180°; round or square objects are not checked), which also counts in the evaluation. The relation checks use each model's oriented footprint instead of its axis-aligned box. **Weighted photo match**: the mean IoU weighted by each object's area in the photo is recorded next to the plain mean (report, CSVs, Match CSV), so that objects seen only as a sliver at the photo's edge (the chairs of table-talk) count less; it is not shown to the model. The prompt asks for it when real sizes and places in the photo conflict (Claude and Gemini had pointed out that the photo's camera looks down), with examples that do not depend on the kind of scene (an object resting on a support with a visible contact comes out too large or small, furniture at its real height does not reach its edges in the photo, far objects look too small; typical tilts for eye-level, downward and upward photos) instead of the table scenes the method was tuned on. The camera is shown in the object list, recorded in the report and CSVs (before and after, per round), saved with the layout and project, undone with the run, and part of the kept best state. **Best state kept**: the scene before the run and after each round are scored (mean photo IoU minus 0.02 per physical issue and per relation issue of the model's own analysis); if an earlier state scores at least 0.01 higher than the last one, the scene is set back to it at the end (a Gemini run on table-talk had dropped from 0.31 after its third round to 0.14). The log, the summary, the report (`kept_round` in the CSVs) and the image sheet say which state was kept, and the values after the run are those of the kept state. **Scene analysis first**: before the placement rounds, the same model analyzes the photo and the object list alone (`report_scene`: what the scene is, the scale reference, each object's real height and width and pose, and relations — on, sits_on, sits_at, faces, in_front_of — with whether each contact is visible in the photo). The placement prompt keeps only general rules and uses the analysis as its plan (it may follow the photo where the analysis is clearly wrong), instead of rules written for particular scenes (people at a cafe table); the analysis is shown in the log and saved in the report. **Relation issues**, a third measure next to the photo match and the physical issues: the relations and real sizes of the analysis that the scene does not satisfy (not on its support's top, not above its seat, more than 0.3 m from or inside the outline of the table one sits at, behind what should be in front, height off by more than a third at the scale reference), given to the model as relation warnings and counted before and after (report, CSVs, image sheet). An analysis whose ids do not match the list is asked for again (ids such as "1" or "o1 woman" are accepted), and the analysis as sent is kept in the report. **Reference analysis** for evaluation (**📐 Ref** in the 3D scene): a JSON file with the relations and real sizes of a photo checked by a person (`samples/cafe-couple.analysis.json`, `samples/table-talk.analysis.json`, `samples/office-desk.analysis.json`, `samples/woman-at-desk.analysis.json`; objects are matched by their label, or by the start of their label and words of their description when only a shortened name is known; relations may be marked as uncertain, and contacts of body parts are recorded but not checked), matched to the objects by label, saved with the project and layout and kept in the browser per photo (so it survives reloading a project saved without it), and never shown to the model. Runs are then also evaluated against it: relation issues on a common basis for all providers (`ref_relation_issues`), and the model's own analysis against it (relations found and correct, contact visibility, mean height error, missing and extra relations). **Finishing**: no warnings is not enough; the model does another round for objects whose photo-match area ratio is outside 0.75-1.33 or whose IoU is clearly lower than the others', unless it can say why they cannot be fixed. After an answer without a tool call (Gemini answers most rounds' renderings with an almost empty text), the request to continue is made once per round, not once per run. Real sizes are matched by scaling uniformly to the analysis' height (OpenAI had stretched cups and the vase to match both height and width). The width (the longer side of the oriented footprint) of objects other than people is also checked (relation warning beyond 1.4 times or 1/1.4 of the analysis' width), and the model may then fix the horizontal proportions of a generated model with scale_axes, keeping its height (a generated table was much longer than the real one). API calls time out after 5 minutes, so a call that does not come back ends the run as failed instead of waiting forever. Gemini calls have an output limit of 32768 tokens: Gemini sometimes repeats the same text until the default limit (65536 tokens, over 5 minutes per call); an answer cut off without a tool call is left out of the conversation and followed by a request to continue. A failed or cancelled run's CSV still has a row per object (before from the record, after as the scene is when it ends). Requests to continue after an answer without a tool call no longer use up the run's turns (a Gemini run that needed four of them ended after 5 of 6 rounds, before seeing its last round, with a summary saying the maximum was reached). An answer without a tool call is followed once by a request to continue (Gemini once answered with a stray text after the first round, which ended the run). People keep their body proportions: stretching a person along one axis is refused (only uniform scaling), and each object's **proportion change** from the generated model is given to the model and recorded (report and CSVs), so a higher photo match cannot come from distorted models unnoticed. The maximum number of rounds per run is set in AI Settings (default 6). **Physical checks** measured on the meshes are given to the model as warnings for each object and counted before and after: floating above the floor or the surface below, sunk into it, and partly inside another model (surface points tested on the meshes by a vote of an upward ray, a sideways ray and the nearest face, because generated meshes often have holes or inner shells that made a single ray miss overlapping people; points within the contact tolerance count as touching; a few points deep inside also count, for a thin table top cutting through a seated person; accelerated by `three-mesh-bvh`). A model standing on the floor is not counted as sunk into a top above it (a seated person's legs under a table). The log ends with the mean photo IoU and the number of physical issues before and after the run, for evaluating Arrange (also in the report, the CSVs and the Match view). Everything needed for evaluation can be saved from the panel, also after a failure or a cancel: **Log** (text report: provider, model, effort, prompt version and app version; total time split into API and local work, each API call's time and tokens; tokens and estimated cost at list prices for Claude models; each round's edits, photo match and physical issues; per-object values before and after; the full log with times), **CSV** (per-object values with the run's settings, times, tokens and cost), **Rounds** (CSV of the rounds and API calls) and **Images** (one PNG with the photo and the three renderings of every round); the run's time and API time also appear in the Processing Times panel, and projects record each run's times, tokens, cost and versions; long comments are shortened in the panel (Gemini returns its reasoning as text) but kept in full in the report; closing the panel keeps the log (**📋 Log** opens it again), and the report of the last run is saved with the project and layout files. **📏 Match** shows the photo match of the current scene as an image over the faded photo (green = overlap, red = photo only, blue = scene only, each object's IoU, legend and mean) and saves it as PNG (1200 px wide) and the values per object as CSV. File names tell the state of the placements (`-edited` by hand, `-arranged-claude` / `-openai` / `-gemini` after Arrange, also when corrected by hand afterwards) for projects, layout files and Match images and CSVs; projects and layout files record each Arrange run (provider, model, time, rounds, outcome, photo match before and after; Undo removes it), and the Match CSV starts with the state and the provider. The Arrange button shows the chosen provider. A panel at the bottom left shows the progress and the elapsed time, and the end is signalled by a green "Arrange finished" header (red when it failed), a short chime, and a mark in the tab title when the page is in the background. The provider is chosen in AI Settings (**Arrange**: Claude by default, or OpenAI with the Responses API or Gemini, which use their detection model), with the same prompt, tools and renderings, so the models can be compared by the photo match; Claude runs with `@anthropic-ai/sdk` from the browser, effort high and the server-side refusal fallback, OpenAI with reasoning effort high.
- **Edit mode of the 3D scene**: **Uniform** scaling (on by default) — any scale handle scales all axes by the same factor, so models keep their proportions; off scales one axis as before. **Undo** / **Redo** buttons and Ctrl+Z / Ctrl+Y (Ctrl+Shift+Z) for moves, rotations, scales and resets (up to 100 steps; loading a layout file starts a new history).
- **Scene layout files**: **Save** in the 3D scene now saves only the layout — each model's position, rotation and scale (by model id), the scene settings (depth range, perspective, alignment, point size) and the camera — as a JSON file of a few KB (`<photo name>_layout-edited_<date-time>.json` if models were placed by hand, otherwise `_layout_`), instead of a GLB of all models (over 100 MB for the sample), e.g. to keep several placements of one project. **Load** reads it into the same project (models are matched by id, or by label and photo box if they were regenerated) and rebuilds the scene if the settings differ. **GLB** still exports the placed models as one GLB file, and **Load** still accepts such files.
- **Processing statistics** (**Stats** in the header): a CSV file with one row per completed object — image sides it touches, mask coverage, estimated hidden extent, edit mask, how the visible part was located, attempts and their results, placement score, front-alignment angle/score/IoU of its 3D model, and processing times — so the method can be evaluated without the browser console. 3D model cards show their alignment angle and score.
- Documentation: a sample photo (`samples/table-talk.webp`, AI-generated) and a walkthrough with a screenshot of every step (detection, masks, cropping, completion, 3D models, depth map, scene, the 3D Scene tab and the scene edited by hand) in the README; a README section on which steps use API credits and how to keep usage low; `docs/hugging-face-spaces.md` (tokens, gated models, the `HF_TOKEN` Space secret, GPU per Space, the changes a Hunyuan3D-2.1 duplicate needs on a dedicated GPU, common errors); `docs/roadmap.md`. All documents in English and Japanese.
- **Highlights** section near the top of the README (partly visible objects at the right size, orientation by render-and-compare, runs in the browser), in English and Japanese.
- `CITATION.cff` with the paper as the preferred citation, so GitHub shows **Cite this repository** (APA and BibTeX).
- A second sample photo, `samples/cafe-couple.webp` (generated with Gemini), and its automatic result, seen from the photo's camera, at the top of the README (`docs/images/scene-hero.webp`). The walkthrough still uses the paper's sample.
- A demo near the top of the README: an animation of the paper's sample turned around in the app (`docs/images/demo-rotate.gif`, automatic placement) and videos of the whole process (`docs/videos/demo.mp4`, 33 s, English captions; `docs/videos/demo-ja.mp4`, 24 s, square, Japanese captions).
- The two test photos of the paper, `samples/office-desk.webp` (a desk without people; objects cut off at the border or hidden behind the desk, a laptop seen from the back of its screen) and `samples/woman-at-desk.webp` (a person seen from the side at an L-shaped desk), described in the README, so that all photos of the paper can be tried.
- A link to the article on Qiita (in Japanese) that explains the method and its implementation, near the top of the README.
- `tools/sam3d/`: a Google Colab notebook (A100) that runs Meta's SAM 3D Objects and SAM 3D Body on a photo and its object masks, aligns the bodies to the objects' scene with the official alignment code, and exports both scenes as GLB in the three.js camera frame with front, side and top views, for comparison with this app. Not part of the app; not yet run end to end.
- A new image of the paper's sample edited by hand (table and chairs moved and scaled; `docs/images/scene-edited.webp`) in the README walkthrough.

### Changed

- README (English and Japanese): a section on **Arrange**: the two stages (analysis of the photo, then placement in rounds), why the instructions are not tailored to the test photos (developed on two photos, tested unchanged on two others), the evaluation with reference analyses, the results of the final runs (Claude on four photos, compared with OpenAI) and the limits seen, with before/after images of the 3D scene. The walkthrough now uses the cafe-couple photo throughout (detection to 3D scene) and ends with the result of Arrange with Claude and its photo match; the before/after images and the comparison of Claude and OpenAI (scenes and photo match) also use cafe-couple; the 3D Scene tab image shows Arrange, Match and Ref. The animation at the top shows the cafe-couple scene after Arrange (`docs/images/demo-rotate-cafe.gif`, also as `docs/videos/scene-rotate-cafe.mp4`).
- Default Gemini models: `gemini-3-pro-preview` → `gemini-pro-latest`, `gemini-3-pro-image-preview` (shut down) → `gemini-3-pro-image`. Gemini calls use the `v1beta` API explicitly (SDK 3.x defaults to `v1`, where such aliases return 404). API keys can be entered in the app; the Google AI Studio key-selection integration was removed.
- JSON output of all vision tasks is enforced with each provider's structured-output feature; the detection result is wrapped as `{"objects": [...]}`.
- AKAZE matching (now only the fallback of layout-preserving completion): the homography (8 parameters) is replaced by a RANSAC fit of uniform scale + translation (3 parameters), the completed image is searched at 1, 1/2 and 1/4 scale, and transparent pixels are composited on white. Matches with too few agreeing points or boxes outside the image are rejected, so the whole-object box is used instead. (The paper, Eq. (2), uses a homography.)
- OpenCV.js 4.10.0 is shipped with the app (`@techstark/opencv-js`, pinned) instead of being loaded from `docs.opencv.org/4.x`, which had stopped initializing.
- Tailwind CSS is built with the app (Tailwind v3 + PostCSS) instead of the Play CDN.
- Saved projects are named `<photo name>_<stage>_<YYYYMMDD-HHMMSS>.json`; the photo name is stored in the project.
- Images sent to Hunyuan3D-2.1 are used as they are (no second background removal by the Space), with alpha below about 10% cleared and fully transparent pixels made white. Before, the Space's RGB conversion brought back the hidden background (a slab under the cups), and nearly invisible specks left by background removal (alpha = 1) became a board behind a chair or fragments at the edges of the generation volume.
- Dependencies: `@google/genai` 1.30 → 3.4, `@gradio/client` 2.0 → 2.8; added `openai`, `@anthropic-ai/sdk` and `three-mesh-bvh` (Arrange) and `@huggingface/transformers` 4.3.2 (SAM 2.1 in the browser, loaded only when used); removed the unused `@google/generative-ai`.

### Fixed

- Reference analyses: an object whose name was not found in the scene was matched by its id (o1, o2, …), so after models were made in another order it could stand for a different object (cafe-couple: the table taken as a mug). Objects with a name are now matched by name only, and an id is never taken twice.
- TRELLIS.2 sometimes failed with a bare "An error occurred" when extracting the GLB (the second call on the Space session). A failed generation is now tried once more with a new session (not when the GPU quota is used up).
- Arrange reports showed an elapsed time such as 119.6 s as "1:00" instead of "2:00".
- PC Box depth now follows Eq. (4) of the paper: the median depth of the non-transparent pixels (alpha > 128) of the object's background-removed image. This code path had never run; boxes and models were placed using the depth at a few fixed points.
- Hugging Face Spaces could not be called from the browser ("Failed to fetch", CORS): `@gradio/client` 2.0 sent `credentials: 'include'`. The Hugging Face token was never sent (the app passed `hf_token`, the client reads `token`), so ZeroGPU usage was not counted against the user's quota.
- AKAZE matching never ran (OpenCV.js did not load), leaked OpenCV objects and computed the box of projected corners wrongly.
- The 3D scene could stay empty or turn blank: a WebGL context was left behind on every rebuild (the browser drops the visible one after about 16), an earlier initialization (React StrictMode) could clear the current scene's models, and a scene rebuilt while its tab was hidden got a 0×0 canvas. The scene now releases its context, ignores stale loads, follows the size of its container and rebuilds if the browser drops its context.
- Person/object classification uses the VLM's `type` (it guessed from label words, so "woman" matched "man").
- Selection counts (e.g. "Generate 3D (10)" with 8 cards) included deleted or replaced items.
- The selection toolbar (All / None / Delete All) overflowed its column on narrow screens; it now wraps.
- Scaling a turned model (e.g. an aligned table) along one axis in the scene's edit mode sheared it: the rotation was on the mesh inside the container that the edit controls scale. The rotation is now on the container, so scaling follows the model's own axes; the placement is unchanged.

### Removed

- The automatic fallback from the official Hugging Face Spaces to the author's private duplicate Spaces (`iwatsuki/*`); duplicates of your own can be entered in AI Settings instead.
- The commercial API integrations (Stability AI, Remove.bg), Stable Fast 3D (it depended on a private Space) and TripoSR (low accuracy). Models generated with TripoSR in saved projects still load.
- **Orientation estimation with Orient Anything** (Estimate Orientation) and the **render-and-fit of partially visible objects** (Fit Partial Objects, with VLM size priors), both added during this version: front alignment gives each model's orientation directly from its completed image, and the visible-part box kept through completion lets the paper's box placement place partly visible objects (the chairs at the image borders of the sample) better than the fit. The Orient Anything Space setting was removed; orientations stored in older projects are ignored.
- Unused code: utility functions, types, state, handlers, component props, never-wired card actions and debug logging; unused parts of `index.html` (AI Studio import map, `<model-viewer>`). TypeScript now reports unused variables (`npm run typecheck`).

## v1.1.0
- **Enhanced 3D Object Placement**: Implemented anchor-based positioning using image vertical coordinates and object types (ground vs. table-top) for more realistic placement.
- **Automatic Scaling**: Added depth-variance based automatic scaling to estimate object thickness and size more accurately.
- **Project Saving Improvements**: Now saves the generated Depth Map and 3D Scene configuration, allowing instant scene reconstruction upon loading without re-using API quotas.
- **Hugging Face Token Support**: Added support for Hugging Face Tokens to bypass ZeroGPU quotas for "Stable Fast 3D" and "Depth Anything V2".
- **Environment Variables**: Added `.env.local` support for secure API key management.
- **UI Improvements**: Fixed 3D model initial orientation (now faces forward) and added depth scale adjustments.

## v1.2.0
- **Precise 3D Bounding Box**: Implemented accurate 3D bounding box calculation using pinhole camera projection and depth map sampling.
- **Visualization Cleanup**: Removed distracting debug 3D bounding boxes (blue) while retaining the projected 2D footprint (yellow).
- **UI Standardization**: Updated Scene Reconstruction UI to English and optimized default depth scale to 0.3.

## v1.3.0
- **Batch Completion Workflow**: Added "Complete All/Complete (N)" button to Extracted tab for direct image completion without background removal, improving workflow efficiency.
- **Automatic Tab Switching**: All batch action buttons now automatically navigate to their respective result tabs (Completed, 3D Models, 3D Scene) for immediate visual feedback.
- **3D Model Viewer Enhancements**: Fixed camera positioning and orientation issues - models now properly centered, visible, and viewed from the front.
    *   **Auto-framing**: Implemented automatic camera distance adjustment based on model size using `camera-orbit="180deg 75deg auto"`.

## v1.4.0
- **Nano Banana Pro (Gemini)**: Improved background removal using Gemini 1.5 Pro with enhanced prompts for pure transparency, tight cropping, and shadow removal.
- **Robust Error Handling**: Implemented strategies to handle API quota limits (429) and service availability issues (410), ensuring smoother operation.
- **Documentation**: Updated project history and requirements documentation.

## v1.5.0
- **High-Fidelity 3D Generation**: Integrated `stabilityai/stable-fast-3d` via Gradio Client for superior 3D model generation compared to the deprecated API.
- **Precision Object Alignment**: Implemented AKAZE feature matching with SSD fallback to perfectly align processed objects with their original positions in the scene.
- **Visual Stability**: Fixed bounding box visualization mismatches by implementing dynamic aspect-ratio containers, ensuring the UI accurately reflects the underlying data.
- **Data Persistence**: Refined bounding box data is now correctly persisted to the project file, ensuring scene integrity across saves.
- **Infrastructure Fixes**: Resolved `model-viewer` CORS issues by switching to Google CDN.

## v1.6.0
- **3D Scene Accuracy Upgrades**:
    - **Distance Scaling**: "Depth Scale" now correctly adjusts Z-distance instead of object thickness.
    - **Vertical Stability**: Fixed floating/sinking objects when adjusting depth; objects now stay anchored to the floor.
    - **Correct Orientation**: All 3D models now face the camera by default.
    - **Precision Sampling**: Depth is now sampled from the visible original part ("Green Box") rather than the full bounding box for accurate placement.
- **Interactive Filtering**: Only models selected in the "3D Models" tab are displayed in the 3D scene. Deselecting removes them instantly.
- **UI Improvements**: Added "Generating..." indicator for single-model generation and updated the Depth Scale slider range (0.5x - 10.0x).

## v1.7.0
- **Local TripoSR Integration**: Added support for local 3D model generation using TripoSR via Gradio API.
- **Configurable API URL**: Added settings to specify custom URL for the local TripoSR server.
- **UX Improvements**: Fixed issue where loading a project file triggered an unwanted reset confirmation dialog.

## v1.8.0
- **Depth-Only 3D Scene**:
    - **Green Bounding Box Alignment**: Fixed green bounding box alignment in DepthOnlyScene to match SingleModelViewer exactly. Green box now maintains the same relative position to the 3D model.
    - **Point Cloud Toggle**: Added "Show Point Cloud" checkbox to toggle depth-based point cloud visibility.
    - **Fallback tightBox2d Calculation**: Added automatic tightBox2d calculation when generating 3D models if not pre-calculated, ensuring all models have proper bounding box data.
- **Bug Fixes**:
    - Fixed issue where some models (e.g., man in blue blazer) had incorrect green bounding boxes due to missing tightBox2d data.
    - Removed purple bounding box display from DepthOnlyScene as per user request.

## v1.9.0
- **Unified 3D Scene**:
    - **Depth-Based Positioning**: Replaced semantic interpretation-based 3D scene (SceneReconstruction) with depth-based positioning from DepthOnlyScene. All 3D models are now positioned using depth map information for more accurate placement.
    - **White Background & Grid**: Added clean white background and grid helper (mesh plane) to the 3D scene for better visualization.
    - **Point Cloud On by Default**: Point cloud is now displayed by default for immediate visual feedback.
    - **Default Depth Scale**: Changed default depth scale to 0.5x for better initial scene composition.
- **Project Save/Load Fix**:
    - Fixed issue where 3D models were not visible in 3D Scene after loading a project file. Selected items are now properly restored.
- **Code Cleanup**:
    - Removed all debug console.log statements (20+) for cleaner production code.
    - Deleted unused SceneReconstruction.tsx component.

## v1.10.0
- **Pose-Aware Image Completion**:
    - Pass object description field to image completion prompts to maintain original poses.
    - Increased vertical padding to 80%, added 30% horizontal padding.

## v1.11.0
- **Pose Preservation Enhancements**:
    - Fixed issue where seated persons became standing. "POSE IS SACRED" rule strictly preserves poses.
- **Data URL Format Fix**:
    - Fixed Data URL format for proper PNG transparency loading.
- **Progressive Background Removal**:
    - UI updates immediately after each image processing completion.
- **Depth Map Optimization**:
    - Skip regeneration if depth map already exists.
    - Removed per-object depth map generation.
- **Overlap Processing Improvements**:
    - Implemented refineOverlaps function for pixel-by-pixel comparison in overlapping regions.
    - RGB color similarity (threshold 40) based comparison preserves differently colored pixels.
- **White to Transparent Conversion**:
    - Added convertWhiteToTransparent function. Converts white backgrounds from Gemini to transparent.

## v1.12.0
- **3D Scene Editing**:
    - **TransformControls Integration**: Interactively move, rotate, and scale 3D models.
    - **Object Selection**: Click Whole Box (orange bounding box) to select models. Highlighted in yellow when selected.
    - **Edit Mode**: Edit ON prevents deselection on empty space click. Gizmo persists after dragging.
    - **Scene Save (GLB)**: Export edited 3D scene to CAD-compatible glTF/GLB format. Opens in Blender, Autodesk, FreeCAD, Unity, etc.
    - **Scene Load**: Import previously saved GLB files to restore scenes.
    - **Position Reset**: Restore selected model to original position/rotation/scale.
- **UI Improvements**:
    - Reordered checkboxes: 3D Models → Whole Boxes → Model Boxes → Point Cloud → PC Boxes
    - Moved Edit row to bottom with Edit toggle on right.
    - Auto-hide Point Cloud, Model Boxes, PC Boxes when entering Edit mode.

## v1.13.0
- **TRELLIS.2 Integration**:
    - Added TRELLIS.2 as a new 3D model generation provider via Hugging Face Spaces.
    - Supports high-quality 3D model generation with configurable parameters.
    - Requires Hugging Face Token for private Space access.
- **HF Token UI**:
    - Added HF Token input field in 3D settings row (visible when TRELLIS.2 or Stable Fast 3D is selected).
    - Token is also configurable via `VITE_HF_TOKEN` in `.env.local`.

## v1.14.0
- **Brightness Slider**:
    - Added dynamic brightness adjustment slider (0.5x-3.0x) for 3D models in the 3D Scene view.
    - Allows real-time brightness adjustment for TRELLIS.2 and other providers.
- **TRELLIS.2 Model Fixes**:
    - Fixed orientation - TRELLIS.2 models now face the correct direction.
    - Fixed color space handling with proper sRGB texture mapping.
    - Added authenticated file download with HF token.
- **Point Cloud Visibility**:
    - Changed default state to hidden (unchecked by default).
    - Fixed toggle functionality to properly show/hide based on checkbox state.
- **Image Completion Improvements**:
    - Increased vertical canvas extension from 80% to 120% for better full-body generation.

## v1.15.0
- **TRELLIS.2 Preprocessing Fix**:
    - Fixed "box/wall" artifacts by properly handling transparent backgrounds.
    - Added 1024x1024 square resize with foreground-centered cropping.
    - Implemented alpha premultiplication and binary alpha mask to prevent semi-transparent pixels from becoming surfaces.
- **Transparent Background for Completed Images**:
    - Added `convertWhiteToTransparent` to image completion workflow.
    - Gemini-generated white backgrounds are now converted to transparent before saving.
- **Object Detection Improvements**:
    - Enhanced bounding box prompt with explicit coordinate definitions and aspect ratio verification.
    - Improved detection accuracy for small objects (cups, vases, etc.).
    - Added automatic numbering for duplicate labels (e.g., "Coffee Cup (1)", "Coffee Cup (2)").
- **Default Provider Change**:
    - TRELLIS.2 is now the default 3D model generation provider.

## v1.16.0
- **Adaptive Canvas Sizing**:
    - Gemini now analyzes cropped images to estimate how much of the body/object is cut off.
    - Canvas expansion is automatically adjusted based on the estimated cutoff (instead of fixed 120%).
    - Supports varying expansion ratios from 120% to 350% depending on image content.
- **Completion Verification with Retry**:
    - After generating a completion, Gemini verifies if the body is fully visible.
    - If parts are still missing (feet, legs, etc.), automatically retries with larger canvas (up to 2 retries).
    - Each retry increases canvas size by 30% for better coverage.
    - Retries always use the original cropped image to avoid propagating white gaps.
- **3D Scene UI Improvements**:
    - Removed brightness slider (models now use default lighting).
    - Default view now shows only 3D Models (Whole Boxes, Model Boxes, Point Cloud, PC Boxes off by default).
    - 3D Scene now preserves state when switching tabs (no reload on tab switch).
- **Processing Indicator Fixes**:
    - Processing spinners now persist when switching tabs during background removal, completion, or 3D generation.
    - Changed `processingIds` from `useRef` to `useState` for proper UI reactivity.
- **Stable Fast 3D Endpoint**:
    - Changed endpoint from `stabilityai/stable-fast-3d` to `iwatsuki/stable-fast-3d`.

## v1.17.0
- **Stable Fast 3D API Fix**:
    - Added dedicated `/generate` API endpoint to `iwatsuki/stable-fast-3d` Hugging Face Space.
    - New endpoint handles all preprocessing (background removal, foreground resize) internally.
    - Eliminates dependency on internal Gradio state (`run_btn`, `background_state`) that caused API calls to fail.
    - Client now uses `/generate` instead of `/run_button` for reliable 3D model generation.
- **3D Scene Update Fix**:
    - Fixed issue where 3D Scene didn't update when generating new models or changing selections.
    - Added `key` prop with selected model IDs to force component re-render on changes.

## v1.17.1
- **Image Completion Improvements**:
    - Changed aspect ratio from 3:4 to 9:16 for persons to provide more vertical space for sitting figures.
    - Enhanced prompt to ensure ALL body parts are complete (head, arms, hands, legs, feet).
    - Added "CRITICAL - ALL BODY PARTS MUST BE FULLY VISIBLE" constraint.
    - No body part should be cut off at ANY edge (top, bottom, left, right).
    - White margin/space required around entire body on all sides.

## v1.17.2
- **Workflow Improvements**:
    - **Completion-First Approach**: Now completes extracted images directly (preserving original background context), then applies RMBG after completion.
    - Original background context helps generative AI better understand pose and environment.
    - Post-completion RMBG prevents white object misdetection.
    - Added "RMBG BG removal after completion" checkbox (default ON).
- **AKAZE Feature Matching Improvements**:
    - **Transparent Image Matching**: Both completed and extracted images are processed with RMBG before matching.
    - **Size Validation**: Rejects detected boxes that are too small (partial matches).
    - **tightBox2d Fallback**: Uses completed image object bounds directly when AKAZE fails.
    - Removed SSD template matching (ineffective for low-texture objects).
- **Remove.bg API Fix**:
    - Changed from `image_url` to `image_file` parameter to support Blob URLs and Data URLs.
- **Auto-Selection of New Items**:
    - Newly generated items in Completed and 3D Models tabs are automatically selected.

## v1.17.3
- **Processing Time Measurement**:
    - Added `performance.now()` timers to major processing functions (analysis, completion, 3D generation, depth map).
    - Per-object timing for image generation, BG removal, and AKAZE feature matching.
    - Re-processing the same object overwrites the previous time record.
- **Processing Times UI Panel**:
    - Floating panel at bottom-right displays all recorded processing times.
    - CSV download button for exporting all timing data.
    - Clear button to reset all records.
- **Project Save/Load**:
    - Processing times are saved in project JSON and restored on load.
    - Backward compatible with older project files.

## v1.18.0
- **Removed BG Removed Tab**: Removed the standalone "BG Removed" tab and all associated batch background removal functionality.
    - Background removal is now only used internally as part of the image completion workflow.
    - Removed standalone functions: batch BG removal, batch trim, overlap refinement.
    - Removed NanoBanana provider option.
- **Simplified Landing Page**: Reduced from 4 workflow cards to 3 (Detect & Crop → Image Completion → 3D Generation).
- **Code Cleanup**: Removed ~400 lines of dead code related to standalone BG removal state, functions, and UI.

## v1.18.1 (last private version)
- **Dead Code Removal**: Removed 6 unused functions (~428 lines) from `utils.ts` and `geminiService.ts`.
- **ZeroGPU Fallback**: Added automatic fallback from original HF Spaces to dedicated GPU spaces (`iwatsuki/*`) when ZeroGPU quota is exhausted.
    - Supported services: RMBG (background removal), Depth Anything V2 (depth estimation), TRELLIS.2 (3D generation).
    - Auto-detects GPU quota errors and retries transparently.
- **Removed Smart Extract**: Removed the "Smart Extract (Fix overlaps)" feature from object cards (`smartExtractObject`, `handleSmartExtract`, UI button).
