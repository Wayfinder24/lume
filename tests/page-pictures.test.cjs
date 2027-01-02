const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readRepoFile, extractFunction, runInVm } = require("./_helpers.cjs");

const src = readRepoFile("src", "js", "27-hover-cards.js");

test("saving a picture past the limit removes the oldest, even one already gone", async () => {
  const disk = new Map([["/p/gone.webp", null], ["/p/old.webp", 1], ["/p/new.webp", 2]]);
  const listed = [...disk.keys()];
  const ctx = runInVm([extractFunction(src, "trimPictures"), extractFunction(src, "savePicture")].join("\n"), {
    PICTURE_DIR: "/p",
    PICTURES_KEPT: 2,
    picturesCleared: 0,
    pictureSaved: new Map(),
    pictureFiles: new Set(["gone.webp", "old.webp", "new.webp"]),
    keepsPictureOf: () => true,
    pictureName: () => "page.webp",
    forgetPicture() {},
    PathUtils: { join: (...parts) => parts.join("/"), filename: (file) => file.split("/").pop() },
    IOUtils: {
      makeDirectory: async () => {},
      write: async (file) => { disk.set(file, 3); listed.push(file); },
      getChildren: async () => [...listed],
      stat: async (file) => {
        if (disk.get(file) === null) throw new Error("no such file");
        return { lastModified: disk.get(file) };
      },
      remove: async (file) => { disk.delete(file); },
    },
  });
  await ctx.savePicture("https://a.test/", { toBlob: (done) => done({ arrayBuffer: async () => new ArrayBuffer(1) }) });
  assert.deepEqual([...disk.keys()], ["/p/new.webp", "/p/page.webp"]);
  assert.deepEqual([...ctx.pictureFiles], ["new.webp", "page.webp"]);
});
