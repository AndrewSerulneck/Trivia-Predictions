#!/usr/bin/env node
// Writes the partner emails to tmp/email-previews/ so their wording can be checked in a
// browser after editing lib/email/partnerEmailCopy.ts. Sample data only — sends nothing,
// reads no secrets, touches no database.
//
//   npm run email:preview
//
// Then open welcome.html, venue-added.html, alert-prizes.html, alert-payment.html and reconnect.html there (the .txt files are the
// plain-text versions mail apps show when HTML is off).
const { mkdirSync, writeFileSync } = require("fs");
const { join } = require("path");
const { buildWelcomeEmail } = require("../lib/email/welcomeEmail.ts");
const { buildVenueAddedEmail } = require("../lib/email/venueAddedEmail.ts");
const { buildPartnerAlertEmail } = require("../lib/email/partnerAlertEmail.ts");
const { buildReconnectEmail } = require("../lib/email/reconnectEmail.ts");

const OUT = join(__dirname, "..", "tmp", "email-previews");
mkdirSync(OUT, { recursive: true });

const welcome = buildWelcomeEmail({
  venueName: "Pacific Street",
  ownerName: "Andrew",
  planAmountCents: 10000,
  dashboardUrl: "https://hightopchallenge.com/owner/dashboard",
});

const venueAdded = buildVenueAddedEmail({
  venueName: "Pacific Street — Hoboken",
  ownerName: "Andrew",
  venueCount: 2,
  thisVenueCents: 7500,
  newMonthlyTotalCents: 17500,
  chargedTodayCents: 3750,
  tvSetupUrl: "https://hightopchallenge.com/owner/account?open=tvs",
  dashboardUrl: "https://play.hightopchallenge.com/owner/dashboard",
});

const alert = (over) => ({
  id: "1", kind: "prize_won", createdAt: "2027-01-18T02:00:00Z", isNew: true, venueName: null, winners: ["kate99"],
  game: null, prize: "Free Appetizer", endsOn: null, byCheck: false, ...over,
});
const alertEmail = (alerts) =>
  buildPartnerAlertEmail({
    alerts,
    alertsUrl: "https://hightopchallenge.com/owner/dashboard?sheet=alerts",
    billingUrl: "https://hightopchallenge.com/owner/billing",
    turnOffUrl: "https://hightopchallenge.com/owner/account?open=alerts",
  });

for (const [name, email] of [
  ["welcome", welcome],
  ["venue-added", venueAdded],
  ["alert-prizes", alertEmail([alert({ venueName: "Pacific Street" }), alert({ winners: ["bobby_t"], prize: "$20.00 gift card", venueName: "Harbor House" })])],
  ["alert-payment", alertEmail([alert({ kind: "payment_failed", winners: [], prize: null })])],
  ["reconnect", buildReconnectEmail({ network: "Instagram", venueName: "Pacific Street", reconnectUrl: "https://hightopchallenge.com/owner/dashboard?sheet=social" })],
]) {
  // Local images make file:// previews work before the new assets are deployed.
  const previewHtml = email.html.replace(/src="https?:\/\/[^/]+\/brand\/email\//g, 'src="../../public/brand/email/');
  writeFileSync(join(OUT, `${name}.html`), previewHtml);
  writeFileSync(join(OUT, `${name}.txt`), `Subject: ${email.subject}\n\n${email.text}\n`);
  console.log(`${name}: "${email.subject}" → tmp/email-previews/${name}.html (+ .txt)`);
}
