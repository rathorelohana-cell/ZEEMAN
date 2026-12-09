export type Item = { id: string; name: string; price: number; veg: boolean; desc: string };
export type Restaurant = { id: string; name: string; cuisine: string; rating: number; eta: number; costForTwo: number; hue: number; menu: Item[] };
export type Status = 'placed' | 'accepted' | 'ready' | 'picked' | 'delivered' | 'rejected';
export type PayMethod = 'upi' | 'card' | 'cod';
export type Order = {
  id: string; restaurantId: string; items: { id: string; qty: number }[];
  subtotal: number; total: number; pay: PayMethod; name: string; address: string; phone: string;
  note: string; status: Status; rider: string | null; time: string;
};

type Raw = [string, number, boolean, string];
const make = (id: string, name: string, cuisine: string, rating: number, eta: number, costForTwo: number, hue: number, menu: Raw[]): Restaurant => ({
  id, name, cuisine, rating, eta, costForTwo, hue,
  menu: menu.map(([n, p, v, d], i) => ({ id: `${id}-${i}`, name: n, price: p, veg: v, desc: d })),
});

// Sample data for the prototype.
export const RESTAURANTS: Restaurant[] = [
  make('r1', 'Spice Route Kitchen', 'North Indian', 4.5, 30, 400, 24, [
    ['Paneer Butter Masala', 280, true, 'Cottage cheese in creamy tomato gravy'],
    ['Butter Chicken', 340, false, 'Tandoori chicken, buttery makhani sauce'],
    ['Dal Makhani', 220, true, 'Slow-cooked black lentils'],
    ['Garlic Naan', 60, true, 'Tandoor bread with garlic'],
    ['Jeera Rice', 140, true, 'Basmati with cumin']]),
  make('r2', 'Dosa Junction', 'South Indian', 4.3, 25, 250, 40, [
    ['Masala Dosa', 120, true, 'Crisp crepe, spiced potato filling'],
    ['Idli Sambar (3)', 90, true, 'Steamed rice cakes with lentil stew'],
    ['Medu Vada (2)', 80, true, 'Lentil doughnuts, coconut chutney'],
    ['Chettinad Chicken', 290, false, 'Peppery Tamil-style curry'],
    ['Filter Coffee', 50, true, 'Strong, frothy, sweet']]),
  make('r3', 'Biryani Bazaar', 'Biryani', 4.6, 35, 450, 12, [
    ['Hyderabadi Chicken Biryani', 320, false, 'Dum-cooked with saffron rice'],
    ['Mutton Biryani', 420, false, 'Tender goat, long-grain rice'],
    ['Veg Dum Biryani', 240, true, 'Seasonal vegetables, mint'],
    ['Mirchi ka Salan', 90, true, 'Chilli and peanut curry'],
    ['Double ka Meetha', 110, true, 'Bread pudding dessert']]),
  make('r4', 'Wok Street', 'Chinese', 4.1, 28, 350, 350, [
    ['Veg Hakka Noodles', 180, true, 'Wok-tossed with vegetables'],
    ['Chilli Chicken', 260, false, 'Indo-Chinese, dry or gravy'],
    ['Veg Manchurian', 200, true, 'Vegetable balls, soy-garlic sauce'],
    ['Fried Rice', 170, true, 'Egg-free, spring onion'],
    ['Hot & Sour Soup', 120, true, 'Peppery and tangy']]),
  make('r5', 'Slice Republic', 'Pizza', 4.2, 32, 500, 8, [
    ['Margherita (medium)', 299, true, 'Tomato, mozzarella, basil'],
    ['Farmhouse (medium)', 399, true, 'Onion, capsicum, mushroom, corn'],
    ['Chicken Tikka Pizza', 449, false, 'Tandoori chicken, onion'],
    ['Garlic Breadsticks', 129, true, 'With cheesy dip'],
    ['Choco Lava Cake', 109, true, 'Warm molten centre']]),
  make('r6', 'Green Bowl Co.', 'Healthy', 4.4, 22, 380, 140, [
    ['Quinoa Power Bowl', 290, true, 'Quinoa, chickpeas, greens, tahini'],
    ['Grilled Chicken Salad', 320, false, 'Lettuce, cherry tomato, herb dressing'],
    ['Paneer Tikka Wrap', 220, true, 'Whole wheat wrap'],
    ['Cold-pressed Juice', 150, true, 'Orange, carrot, ginger'],
    ['Greek Yogurt Parfait', 160, true, 'Berries and granola']]),
];

export const FLOW: Status[] = ['placed', 'accepted', 'ready', 'picked', 'delivered'];
export const LABEL: Record<Status, string> = {
  placed: 'Order placed', accepted: 'Restaurant is preparing', ready: 'Ready for pickup',
  picked: 'Rider on the way', delivered: 'Delivered', rejected: 'Declined by restaurant',
};
// Placeholder business rules, to be confirmed.
export const DELIVERY_FEE = 39;
export const FREE_DELIVERY_OVER = 499;
export const TAX_RATE = 0.05;
export const RIDER_PAYOUT = 45;

export const findRestaurant = (id: string) => RESTAURANTS.find(r => r.id === id)!;
export const findItem = (id: string) => findRestaurant(id.split('-')[0]).menu.find(i => i.id === id)!;
export const inr = (n: number) => '₹' + n.toLocaleString('en-IN');
