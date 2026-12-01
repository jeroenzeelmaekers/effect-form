import { layerHttp } from "@effect/ui/html/HtmlServerHttp";
import { document } from "virtual:@effect/ui/document";

import { App } from "@/app";
import { AppRoute } from "@/routes";

export default layerHttp(App, {
  routes: AppRoute,
  document,
  base: import.meta.env.BASE_URL,
});

export const prerender = [AppRoute.Home.href(), AppRoute.About.href(), "/404"];
