# SAM 3D on Google Colab (for comparison)

[日本語は下](#日本語)

`sam3d_colab.ipynb` runs Meta's [SAM 3D Objects](https://github.com/facebookresearch/sam-3d-objects) and [SAM 3D Body](https://github.com/facebookresearch/sam-3d-body) on your own photo and object masks (one PNG per object) on a Google Colab A100 GPU, to compare their scenes with this app's. It is not part of the app. The notebook's text is in Japanese.

- **SAM 3D Objects** reconstructs each masked object and its layout (rotation, translation, scale) in the camera frame. Output: `scene.glb` in the three.js / glTF camera frame (camera at the origin looking down −z, y up), per-object meshes, poses and a Gaussian-splat preview.
- **SAM 3D Body** reconstructs each person mask (selected by name, e.g. `man`, `woman`, `person`) as a body mesh. The focal length is estimated once with MoGe and given to both models, and each body is aligned to the MoGe point cloud inside its mask with the official alignment code (`notebook/mesh_alignment.py` of sam-3d-objects). Output: `scene_body.glb` (objects from SAM 3D Objects, people from SAM 3D Body, same frame).
- `views.png` shows both scenes over the photo and from the front, the side and the top, so that floating objects, interpenetration and body proportions can be compared.

Requirements: access to the gated Hugging Face models [facebook/sam-3d-objects](https://huggingface.co/facebook/sam-3d-objects) and [facebook/sam-3d-body-dinov3](https://huggingface.co/facebook/sam-3d-body-dinov3) (or `-vith`), a Hugging Face read token stored as the Colab secret `HF_TOKEN`, and an A100 (32 GB or more of GPU memory). The first setup takes tens of minutes.

The notebook has not yet been run end to end. SAM 3D's code and weights are under the SAM License; check it, and how to credit SAM 3D, before publishing results.

## 日本語

`sam3d_colab.ipynb` は、Meta の SAM 3D Objects と SAM 3D Body を、自分の写真と物体ごとのマスク（PNG）で Google Colab の A100 で動かし、このアプリのシーンと比べるためのノートブックです。アプリの一部ではありません。

- SAM 3D Objects で全物体を復元して `scene.glb` を作り、人物のマスク（名前に `man`・`woman`・`person` などを含むもの）は SAM 3D Body でも復元して、公式の位置合わせで同じ座標にそろえた `scene_body.glb` を作ります。
- `views.png` で、2つのシーンを写真に重ねた図と、正面・横・上から見た図を比べられます。
- Hugging Face の2つのモデルの利用申請の承認、Colab のシークレット `HF_TOKEN`、A100 が必要です。手順はノートブックの最初に書いてあります。
- まだ最後まで通して実行していません。SAM 3D のコードと重みは SAM License です。結果を公開するときは、ライセンスと出典の書き方を確かめてください。
