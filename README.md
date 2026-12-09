# ZEEMAN

Food delivery app for Android and iOS, built with Expo (React Native) from one codebase.
One app holds three experiences, switched from the bottom bar while this is a prototype:

- **Customer:** browse and search restaurants, filter by cuisine or veg only, open menus, build a cart, check out with a mock payment (UPI, card, cash on delivery), and track the order.
- **Restaurant:** accept or decline orders, mark them ready, mark dishes sold out.
- **Rider:** go online, accept ready pickups, mark them delivered, see earnings.

All data is sample data and lives on the phone (AsyncStorage). There is no server yet, so the three roles only see each other's changes on the same phone.

## Try it on your phone

1. Install Node.js 20 or newer on your computer.
2. Install **Expo Go** on your phone from the Play Store or App Store.
3. In this folder run `npm install` then `npx expo start`.
4. Scan the QR code with the camera (iPhone) or the Expo Go app (Android). Phone and computer must be on the same Wi-Fi.

## Build store apps

Use EAS Build (no Mac needed for iOS): `npx eas-cli@latest build --platform all`.
You will need an Expo account, a Google Play developer account and an Apple Developer account.

## Code map

- `App.tsx` header and role switch
- `src/data.ts` sample restaurants, order statuses, placeholder fees
- `src/store.tsx` cart, orders and saved state
- `src/screens/Customer.tsx` home, menu, checkout, order tracking
- `src/screens/Partner.tsx` restaurant and rider apps
- `src/ui.tsx` shared buttons, cards, food illustrations

## Placeholders to confirm

Prices in rupees, ₹39 delivery fee (free over ₹499), 5% tax, ₹45 rider payout, app id `com.zeeman.app`.
