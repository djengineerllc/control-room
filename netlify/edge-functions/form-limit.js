// Stops one visitor flooding the forms: after 10 tries in a minute, Netlify
// answers "too many requests" until the minute is up. The form guard turns away
// entries sent anywhere but the thanks pages, so only those need a limit.
export default function formLimit() {}

export const config = {
  path: "/:section/thanks/",
  method: "POST", // looking at a thanks page isn't a try
  onError: "bypass",
  rateLimit: { windowLimit: 10, windowSize: 60, aggregateBy: ["ip", "domain"] },
};
