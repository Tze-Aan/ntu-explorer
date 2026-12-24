"""Builds data/food.json: where to eat on campus, with opening hours from NTU's outlet directory.

    python3 tools/build_food.py

Run it again whenever NTU changes the hours. What each outlet sells and where it stands are in OUTLETS below.
If NTU adds an outlet or writes its hours in a new way, the script says so instead of guessing.
"""
import datetime, html, json, pathlib, re, urllib.request

URL = 'https://www.ntu.edu.sg/life-at-ntu/leisure-and-dining/general-directory/GetLocations/?page=%d'
OUT = pathlib.Path(__file__).parent.parent / 'data' / 'food.json'

# id: (start of the name in the directory, name in the game, what it sells, where)
# where is a sign from data/shops.json, a place from data/places.json, or [x, y, height] in metres.
# For a place, `area` says how to find the outlet from there, because its exact spot is not on our map.
OUTLETS = {
    'blue-ocean': ('Blue Ocean', 'Blue Ocean Kopi & Toast', 'Kopi, teh and toast sets', 'Blue Ocean Kopi & Toast'),
    'starbucks': ('Starbucks', 'Starbucks', 'Coffee, cakes and sandwiches', 'Starbucks'),
    'subway': ('Subway', 'Subway', 'Sandwiches and wraps made to order', 'Subway'),
    'mcdonalds': ("McDonald's", "McDonald's", 'Burgers, fries and breakfast sets', "McDonald's"),
    'pen-and-inc': ('PEN & INC', 'Pen & Inc', 'A sit-down restaurant and bar', 'Pen & Inc'),
    'popeyes': ('Popeyes', 'Popeyes', 'Fried chicken, biscuits and burgers', 'Popeyes'),
    'encik-tan': ('Encik Tan', 'Encik Tan', 'Local noodles, rice sets and sides', 'Encik Tan'),
    'north-spine-food-court': ('North Spine Food Court', 'North Spine Food Court', 'The big Koufu food court, with many stalls under one roof', [-70, 186, 4.3], 'Level 2 of Block N2.1, above the plaza shops'),
    'boost': ('Boost', 'Boost', 'Juices and smoothies', 'Boost'),
    'bismillah': ('Bismillah', 'Bismillah Biryani', 'Biryani', 'Bismillah Biryani'),
    'venture-drive': ('Venture Drive Coffee at North', 'Venture Drive Coffee', 'Coffee', 'Venture Drive Coffee'),
    'soup-spoon': ('The Soup Spoon', 'Soup Spoon Union', 'Soups, salads and sandwiches', 'Soup Spoon Union'),
    'paiks-bibim': ("Paik's", "Paik's Bibim", 'Korean rice bowls', "Paik's Bibim"),
    'seven-tea': ('7 Tea', '7-Tea', 'Tea drinks', '7-Tea'),
    'pasta-express': ('Pasta Express', 'Pasta Express', 'Pasta', 'Pasta Express'),
    'crowded-bowl': ('The Crowded Bowl at North', 'The Crowded Bowl', 'Meat-free bowls', 'The Crowded Bowl'),
    'thai-dynasty': ('Thai Dynasty', 'Thai Dynasty Express', 'Thai rice and noodle dishes', 'Thai Dynasty Express'),
    'gelare': ('Geláre', 'Geláre', 'Ice cream and waffles', 'Geláre'),
    'bakery-cuisine': ('Bakery Cuisine', 'Bakery Cuisine', 'Buns, bread and pastries', 'Bakery Cuisine'),
    'each-a-cup': ('Each-A-Cup', 'Each-A-Cup', 'Bubble tea', 'Each-A-Cup'),
    'qq-rice': ('QQ Rice', 'QQ Rice', 'Rice rolls with the fillings you pick', 'QQ Rice'),
    'chicha': ('CHICHA', 'CHICHA San Chen', 'Taiwanese tea and bubble tea', 'CHICHA San Chen'),
    'yew-kee': ('Yew Kee', 'Yew Kee', 'Braised duck rice and noodles', 'Yew Kee'),
    'mr-bean': ('Mr Bean', 'Mr Bean', 'Soya milk, pancakes and beancurd', 'Mr Bean'),
    'prime-north-spine': ('Prime Supermarket at North', 'Prime Supermarket', 'Groceries, fruit and snacks', 'Prime Supermarket'),
    'cheers': ('Cheers', 'Cheers', 'Snacks and drinks', 'Cheers'),
    'luckin': ('luckin', 'luckin coffee', 'Coffee', 'luckin coffee'),
    'south-spine-food-court': ('South Spine Food Court', 'South Spine Food Court', "Foodies' Clan, a round food court with many stalls", 'koufu-south-spine', 'Level B4 of the South Spine, below Lee Kong Chian Lecture Theatre'),
    'coffee-faculty': ('Coffee Faculty', 'Coffee Faculty', 'Coffee and light bites', 'nanyang-auditorium', 'SS1-01-05, near Nanyang Auditorium'),
    'co-op-cafe': ('Co-op @ NTU Cafe', 'Co-op @ NTU Cafe', 'Drinks and light bites', 'the-hive', 'Level B5 of The Hive'),
    'dominos': ("Domino's", "Domino's Pizza", 'Pizza', 'the-arc', 'Level B1 of The Arc'),
    'crowded-bowl-wcy': ('The Crowded Bowl at Wee', 'The Crowded Bowl, Gaia', 'Meat-free bowls', 'gaia', 'Wee Cho Yaw Plaza (Gaia), Level 1'),
    'venture-drive-wcy': ('Venture Drive Coffee at Wee', 'Venture Drive Coffee, Gaia', 'Coffee', 'gaia', 'Wee Cho Yaw Plaza (Gaia), Level 1'),
    'quad-cafe': ('Quad Cafe', 'Quad Cafe', 'A canteen for the biology and medicine side of campus', [-196, -87], 'School of Biological Sciences, Level B1'),
    'junes': ("June's", "June's Breathe Cafe", 'Coffee and cafe food', [-306, -122], 'Medical school, Experimental Medicine Building, Level 3'),
    'c71': ('Connect 71', 'Connect 71 Cafe', 'Cafe food', [60, 318], 'NTU Innovation Centre'),
    'food-court-1': ('Food Court 1 ', 'Food Court 1', 'A hall food court with several stalls', 'hall-1', 'Hall 1'),
    'food-court-2': ('Food Court 2', 'Food Court 2', 'A hall food court with several stalls', 'canteen-2', 'Hall 2'),
    'food-court-4': ('Food Court 4', 'Food Court 4', 'A hall food court with several stalls', 'hall-4', 'Hall 4'),
    'food-court-9': ('Food Court 9', 'Food Court 9', 'A hall food court with several stalls', 'halls-8-9', 'Hall 9'),
    'food-court-11': ('Food Court 11', 'Food Court 11', 'A hall food court with several stalls', 'halls-10-11', 'Hall 11'),
    'food-court-14': ('Food Court 14', 'Food Court 14', 'A hall food court with several stalls', 'halls-14-15', 'Hall 14'),
    'food-court-16': ('Food Court 16', 'Food Court 16', 'A hall food court with several stalls', 'halls-3-16', 'Hall 16'),
    'andes': ('ANDES', 'ANDES by ASTONS', 'Western food', 'halls-12-13', 'Hall 13'),
    'north-hill-food-court': ('North Hill Food Court', 'North Hill Food Court', 'A hall food court with several stalls', 'north-hill', 'North Hill, Block 21A'),
    'hill-yard': ('Hill Yard', 'Hill Yard', 'A restaurant at North Hill', 'north-hill', 'North Hill, Block 20A'),
    'hot-hideout': ('A Hot Hideout', 'A Hot Hideout', 'Mala with the ingredients you pick', 'north-hill', 'Tanjong Hall, Block 20A'),
    'anandas-taj': ("Ananda's", "Ananda's TAJ", 'Indian food', 'north-hill', 'Binjai Hall, Block 19A'),
    'nie-food-court': ('Food Court @ NIE', 'NIE Food Court', 'The canteen at NIE', 'nie', 'NIE'),
    'man-le': ('Man Le', 'Man Le', 'A Chinese restaurant', 'campus-clubhouse', 'Campus Clubhouse, basement'),
    'paolo': ('Paolo', 'Paolo Sports Bar', 'Bar food and drinks', 'campus-clubhouse', 'Campus Clubhouse'),
    'nanyang-crescent-food-court': ('Nanyang Crescent Food Court', 'Nanyang Crescent Food Court', 'A hall food court', 'nanyang-crescent-halls', 'Saraca Hall'),
    'pioneer-food-court': ('Pioneer Food Court', 'Pioneer Food Court', 'A hall food court', 'pioneer-crescent', 'Pioneer Hall'),
}
# In the directory as food, but not a stall in the game: inside another outlet, unmanned, or not on our map.
SKIP = ('Acai Guru', 'Wok Express', 'Chateraise', 'Mad Roaster', 'Vending Machine', '7-Eleven at Hall 2', 'Prime Supermarket at Hall 2', '7 Link', 'Octobox')

MONTH = {m: i + 1 for i, m in enumerate('Jan Feb Mar Apr May Jun Jul Aug Sep Oct Nov Dec'.split())}
DAYS = {'Daily': (0, 1, 2, 3), 'Mon to Sun': (0, 1, 2), 'Mon to Fri': (0,), 'Mon to Sat': (0, 1), 'Sat': (1,), 'Sun': (2,), 'PH': (3,)}


def minutes(t):
    h, m, half = re.fullmatch(r'(\d+)(?:\.(\d+))?(am|pm|mn)', t).groups()
    return 1440 if half == 'mn' else (int(h) % 12 + (12 if half == 'pm' else 0)) * 60 + int(m or 0)


def spans(text):
    """'11.30am to 3pm; 5.30pm to 10pm' as [[690, 900], [1050, 1320]]. Closed is an empty list."""
    text = re.sub(r'\(.*?\)', '', text).strip()
    if text.startswith('Closed'): return []
    if re.fullmatch(r'24[ -]hours?( daily)?', text): return [[0, 1440]]
    if 'reservation' in text: return []
    return [[minutes(t) for t in part.strip().split(' to ')] for part in text.split(';')]


def dates(text):
    """'24-25 Dec & 31 Dec 2026; 1 Jan 2027' as a list of days. None if it is not about dates."""
    text = re.sub(r'\s+', ' ', text)
    m = re.fullmatch(r'(\d+) (\w{3}) (\d{4}) (?:to|-) (?:(\d+) )?(\w{3}) (\d{4})', text)
    if m:                                              # from one day to another. "Feb 2027" means until February starts.
        a, b = datetime.date(int(m[3]), MONTH[m[2]], int(m[1])), datetime.date(int(m[6]), MONTH[m[5]], int(m[4] or 1))
        return [a.isoformat(), 'to', (b if m[4] else b - datetime.timedelta(1)).isoformat()]
    if not re.search(r'\d (?:Dec|Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov)', text): return None
    out, month, year = [], None, None
    for part in reversed(re.split(r' & |; ', text)):   # the month and year are written once, after the last day they belong to
        m = re.fullmatch(r'(\d+)(?:-(\d+))?(?: (\w{3}))?(?: (\d{4}))?', part)
        month, year = MONTH[m[3]] if m[3] else month, int(m[4]) if m[4] else year
        out += [datetime.date(year, month, d).isoformat() for d in range(int(m[1]), int(m[2] or m[1]) + 1)]
    return sorted(out)


def hours(text):
    """Opening hours by [weekday, Saturday, Sunday, public holiday], plus the days that differ. None means the directory does not say."""
    out = {'term': [None] * 4, 'vacation': [None] * 4, 'dates': {}}
    for line in filter(None, (re.sub(r'\s+', ' ', html.unescape(l)).strip() for l in re.split(r'<br ?/?>|\n', text))):
        if line.startswith('Unmanned Store'):          # staff leave, but the shop stays open
            return {'term': [[[0, 1440]]] * 4, 'dates': {}}
        m = re.fullmatch(r'(?:School (Term|Vacation) - )?(.+?): (.+)', line)
        when, days, value = m.groups()
        on = dates(days)
        if on is not None:
            if 'to' not in on: out['dates'].update((d, spans(value)) for d in on)
            elif not spans(value): out['closed'] = [on[0], on[2]]
            else: raise ValueError(f'Special hours over a range of days are not handled yet: {line}')
            continue
        for d in re.split(r', | & ', days.replace('Mon - Fri', 'Mon to Fri')):
            for season in ([when.lower()] if when else ['term', 'vacation']):
                for i in DAYS[d]: out[season][i] = spans(value)
    if out['vacation'] == out['term']: del out['vacation']
    return out


def main():
    items, page, pages = [], 1, 1
    while page <= pages:
        with urllib.request.urlopen(urllib.request.Request(URL % page, headers={'User-Agent': 'campus-guide-tool'})) as r: d = json.load(r)
        items += d['items']; pages = d['totalPages']; page += 1
    out, used = [], set()
    for id, (start, name, what, where, *area) in OUTLETS.items():
        found = [i for i in items if (i['title'] + ' ').startswith(start)]
        if len(found) != 1:
            print(f'{name}: found {len(found)} times in the directory, left out'); continue
        i = found[0]; used.add(i['title'])
        o = {'id': id, 'name': name, 'what': what, 'hours': hours(i['operatingHours'])}
        o['pos' if isinstance(where, list) else 'place' if where.islower() and ' ' not in where else 'shop'] = where
        if area: o['area'] = area[0]
        note = i['title'].split(' - ', 1)[1] if ' - ' in i['title'] else ''
        if 'egetarian' in note: o['veg'] = 'Meat-free' if 'Vegetarian/Meat-free' in note and 'option' not in note else 'Vegetarian options'
        if 'alal' in note: o['halal'] = 'Halal-certified options' if 'Halal certified option' in note else 'Halal certified'
        if 'Muslim-operated' in note: o['muslim'] = 'Muslim-operated options' if 'Muslim-operated option' in note else 'Muslim-operated'
        out.append(o)
    for i in items:
        if i['title'] not in used and not i['title'].startswith(SKIP): print('Not in the game:', i['title'])
    body = ',\n  '.join(json.dumps(o, ensure_ascii=False, separators=(',', ':')) for o in out)
    today = datetime.date.today()
    OUT.write_text(f'{{"checked":"{today:%B %Y}","list":[\n  {body}\n]}}\n')
    print(len(out), 'outlets')


if __name__ == '__main__': main()
