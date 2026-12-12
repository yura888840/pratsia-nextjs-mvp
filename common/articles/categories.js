import { translate } from "../i18n/index.js";
export const categories = [
  ["search", translate("articles.search")],
  ["resume", translate("articles.resume")],
  ["interview", translate("articles.interview")],
  ["career", translate("articles.career")],
  ["salary", translate("articles.salary")],
  ["employers", translate("articles.employers")],
].map(([slug, label]) => ({ slug, label }));

export function categoryFor(slug) {
  return categories.find((item) => item.slug === slug);
}

export function articlePath(article) {
  return "/articles/" + article.category + "/" + article.slug;
}
