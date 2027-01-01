import assert from "node:assert/strict";
import { sectionUpdate, sectionValues } from "../src/features/site/site-edit.ts";

const draft = {
  name: "  Cabang Baru  ", slug: " baru ", status: "active", city: " ", address: " Jalan Baru ", phone: "",
  photos: [{ src: " https://example.test/a.jpg ", alt: " Foto " }, { src: " ", alt: "" }],
};
assert.deepEqual(sectionUpdate("identity", draft), { name: "Cabang Baru", slug: "baru", status: "active" });
assert.deepEqual(sectionUpdate("location", draft), { city: "", address: "Jalan Baru", phone: "" });
assert.deepEqual(sectionUpdate("photos", draft), { photos: [{ src: "https://example.test/a.jpg", alt: "Foto" }] });
const before = { ...draft, photos: [] };
assert.deepEqual(sectionValues(before, "identity"), sectionValues({ ...before, city: "Lokasi baru" }, "identity"));
assert.notDeepEqual(sectionValues(before, "identity"), sectionValues({ ...before, name: "Nama lain" }, "identity"));
console.log("Site section update checks passed");
