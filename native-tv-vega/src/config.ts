// Build settings for the Vega OS app (docs/fire-tv-app-plan.md Phase 13). No React Native imports: tests read this file.

/** Sent as ` HightopChallengeTV/<version>` and stamped on the package by scripts/build.sh. */
export const APP_VERSION = "1.0.0";
/** Must rise with every VPKG sent to Amazon. Independent of the Fire OS versionCode. */
export const BUILD_NUMBER = 1;

/** Must equal the Fire OS applicationId: both builds share one Appstore listing. */
export const PACKAGE_ID = "com.hightopchallenge.tv";

export const START_URL = "https://hightopchallenge.com/tv-app";
export const SITE_HOSTS: readonly string[] = ["hightopchallenge.com", "www.hightopchallenge.com", "play.hightopchallenge.com"];

/**
 * Vega has no keep-screen-on API, and Amazon says the screensaver is not for apps to override. A playing audio session
 * is the only thing known to hold it off (src/keepAwake.ts). Unsupported by Amazon. Plan D42: a store build may
 * ship with this on, once it has held the screen for a whole game night.
 */
export const SILENT_AUDIO_KEEP_AWAKE = true;
