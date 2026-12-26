import { JsonLd } from "@/components/json-ld";
import { getExperiences, getProfile, readAtRequestTimeWithoutApi } from "@/lib/api/public";
import { homeStructuredData } from "@/lib/structured-data";

/** Tells search engines the site's name and who it is about. */
export async function HomeStructuredData() {
  await readAtRequestTimeWithoutApi();
  const [profile, experiences] = await Promise.all([getProfile(), getExperiences()]);
  return <JsonLd nodes={homeStructuredData({ profile, experiences })} />;
}
