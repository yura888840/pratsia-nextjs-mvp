import { translate } from "../i18n/index.js";
export const categories = [
  {
    slug: "search",
    label: translate("articles.search"),
    description: translate("articles.search.intro"),
  },
  {
    slug: "resume",
    label: translate("articles.resume"),
    description: translate("articles.resume.intro"),
  },
  {
    slug: "interview",
    label: translate("articles.interview"),
    description: translate("articles.interview.intro"),
  },
  {
    slug: "career",
    label: translate("articles.career"),
    description: translate("articles.career.intro"),
  },
  {
    slug: "salary",
    label: translate("articles.salary"),
    description: translate("articles.salary.intro"),
  },
  {
    slug: "conditions",
    label: translate("articles.conditions"),
    description: translate("articles.conditions.intro"),
  },
  {
    slug: "employers",
    label: translate("articles.employers"),
    description: translate("articles.employers.intro"),
  },
];

export function categoryFor(slug) {
  return categories.find((item) => item.slug === slug);
}

export function articlePath(article) {
  return "/articles/" + article.category + "/" + article.slug;
}
