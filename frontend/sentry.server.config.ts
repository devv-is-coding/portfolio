import * as Sentry from "@sentry/nextjs";
import { SENTRY_OPTIONS } from "@/lib/sentry";

Sentry.init(SENTRY_OPTIONS);
