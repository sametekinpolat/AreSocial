import { Share } from "react-native";
import { sharePost } from "@/components/post/post-card";
import { appPathForLink } from "@/lib/deep-links";
import { makePost } from "./fixtures";

jest.mock("@/lib/config", () => ({ API_URL: "http://192.168.1.20:3000", isApiConfigured: true }));

describe("sharing a post with a Turkish title (#494)", () => {
  const post = makePost({ title: "Öğrenci işleri çok yavaş" });
  const base = `http://192.168.1.20:3000/communities/cs_students/comments/${post.id}`;

  it("shares an address with readable words", () => {
    const share = jest.spyOn(Share, "share").mockResolvedValue({ action: "sharedAction", activityType: undefined });
    sharePost(post);
    const url = `${base}/ogrenci_isleri_cok_yavas`;
    expect(share).toHaveBeenCalledWith({ title: post.title, message: url, url });
  });

  it("opens the same post from the new address and from one shared before", () => {
    for (const words of ["ogrenci_isleri_cok_yavas", "renci_ileri_ok_yava"]) {
      expect(appPathForLink(`${base}/${words}`)).toBe(`/posts/${post.id}`);
    }
  });
});
