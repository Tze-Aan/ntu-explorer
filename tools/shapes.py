"""Corrections to the open map data, written by hand.

The outlines in the open map are good, but it does not know what a roof looks like, some courts
and pools are marked as buildings, and yards in the middle of a building are often missing.
Every entry was read by eye from satellite views and street photos and typed in here.
Units are metres, x east and y north, the same as in build_map.py. Angles are in degrees,
anticlockwise from east.
"""
import json, math, os
import shapely, shapely.affinity, shapely.geometry as g
from shapely.ops import unary_union

def polys(s):
    if s.is_empty: return []
    if s.geom_type == 'Polygon': return [s]
    return [p for q in getattr(s, 'geoms', []) for p in polys(q)]
def rect(x, y, l, w, a=0): return shapely.affinity.rotate(g.box(x - l / 2, y - w / 2, x + l / 2, y + w / 2), a)
P, box = g.Polygon, g.box

# ---- Not buildings: courts, pools, steps and covered walks that the map calls buildings ----
DROP = [(762, 304), (-25, 640), (803, 303), (784, 308), (822, 298), (875, 283), (870, 323), (858, 328), (860, 287), (847, 290), (910, 529), (741, 501), (765, 500),
        (375, 273), (-306, 475), (-276, 525), (-270, 486), (-291, 578), (-132, -81), (58, -25), (-60, 274), (-245, -418), (-238, -389), (-288, 55), (246, -96), (860, 478), (396, -160),
        (899, 315), (884, 319), (890, 279), (772, 423), (-428, 518), (-343, 514), (479, 1052), (453, 620), (452, 749), (702, -148), (529, 989), (452, 717),
        (936, 460), (934, 455), (925, 460), (932, 473), (925, 469), (909, 461)]                     # The Wave's north end: one block, drawn in src/details.js
def dropped(q): return any(q.contains(g.Point(p)) or q.distance(g.Point(p)) < 1 for p in DROP)

HALLS = json.load(open(os.path.join(os.path.dirname(os.path.abspath(__file__)), '..', 'data', 'halls.json')))      # name boards, porches, palms and parking at the halls
HALL_CLEAR = unary_union([g.Point(b[2], b[3]).buffer(5) for b in HALLS['boards']] + [g.Point(b[1], b[2]).buffer(9) for b in HALLS['porches']] + [g.Point(x, y).buffer(r) for x, y, r in HALLS['clear']] + [g.LineString([b[:2], b[2:4]]).buffer(4) for b in HALLS['bays']] + [box(792, 629, 808, 653)]
                         # no trees on the palm strip and porch at Block 100, the gate drive of the science school, the ramp at NIE Block 3, the medical school bridge
                         + [g.Point(x, y).buffer(r) for x, y, r in ((886, 630, 9), (876, 632, 7), (903, 631, 7), (888, 648, 8), (891, 617, 8), (20, -330, 9), (-395, 212, 9), (-277, -69, 8), (-262, -69, 8), (-283, -84, 7), (848, 116, 8), (860, 114, 9), (872, 114, 8), (549, 996, 6), (680, 990, 6), (842, 925, 7), (219, 404, 7), (642, 356, 5), (690, 648, 5), (744, 327, 5), (239, 951, 8), (156, 4, 11), (546, -179, 6), (557, -179, 6), (577, -23, 5), (836, 596, 7), (829, 603, 4), (667, 757, 7), (-297, -26, 5.5), (-104, 585, 4))]
                         + [g.LineString([(744, 391), (761, 451)]).buffer(4)])
HALL_CLEAR = HALL_CLEAR.union(g.LineString([(622.8, 46.6), (628.4, 39.6), (635.4, 24.1), (642.2, 8.6), (659.2, -43.9)]).buffer(3.5))
RED_YARD = g.Point(54, 584).buffer(13)                                                    # the yard with the round island at Hall 3
RED_ROAD = g.LineString([(-3, 505), (108, 621)]).buffer(9).union(g.Point(56, 588).buffer(16))                                 # the brick road between Halls 3 and 16
# Car parks and brick yards that the open map leaves out, after satellite views
CAR_PARKS = [P([(-101.8, -317.2), (-86.4, -300.2), (-61.6, -322.6), (-77, -339.6)])]           # between S1 and S2
CAR_AISLES = unary_union([g.LineString([(-95.4, -303.6), (-64.2, -331.8)]).buffer(2.9)])                     # the lane between the rows
HALL_CLEAR = unary_union([HALL_CLEAR] + [g.Point(x, y).buffer(r) for x, y, r in ((795, 103, 7), (781, 108, 9), (478, 985, 7), (490, 990, 7), (503, 994, 6))])
HALL_CLEAR = HALL_CLEAR.union(box(514, 268, 527, 305)).union(g.LineString([(513, 142), (526, 94)]).buffer(6))
HALL_CLEAR = HALL_CLEAR.union(unary_union([g.Point(x, y).buffer(r) for x, y, r in ((143, 358, 5), (148, 366, 5), (131, 360, 4), (136, 367, 4), (140, 375, 4), (203, 398, 9), (194, 405, 7), (161, 820, 5), (167, 826, 4), (842, 594, 5), (932, 1156, 6))]).union(g.LineString([(294, 335), (343, 374)]).buffer(1.6)))
HALL_CLEAR = HALL_CLEAR.union(unary_union([g.Point(x, y).buffer(r) for x, y, r in ((714, 1178, 9), (719, 1164, 7), (538, 84, 9), (545, 86, 6), (-146, -217, 9), (-136, -212, 7), (-126, -202, 7), (515, 12, 6), (513, 0, 6), (750, 311, 7), (756, 303, 6), (936, 80, 6), (939, 97, 6), (893, 36, 6))]))      # looked at on 30 December
HALL_CLEAR = HALL_CLEAR.union(unary_union([g.LineString([(256, -364), (257, -345), (256, -318)]).buffer(6)] + [g.Point(x, y).buffer(r) for x, y, r in ((540, -180, 7), (890.7, 116.8, 4), (544.5, 318.3, 5), (555.6, 322.2, 3), (594, 509, 3), (-316, -28, 2))]))      # and in the evening
HALL_CLEAR = HALL_CLEAR.union(unary_union([g.LineString([(-42, -360), (-12, -330)]).buffer(8), g.LineString([(214, 100), (214, 185)]).buffer(5), g.LineString([(204, 173), (214, 173)]).buffer(8)] + [g.Point(x, y).buffer(r) for x, y, r in ((520, 977, 6), (647, 88, 8), (652, 88, 6), (866, 700, 7), (-60, -317, 6), (596, 597, 8), (590, 600, 6), (606, 592, 6), (917, 695, 6), (152, -106, 5), (720, 310, 8), (728, 306, 7))]))      # third look on 30 December
NO_PARKING = box(769, 99.5, 803, 118.5)      # the planted island in front of Crescent Hall
BRICK_YARD = unary_union([box(794.6, 631.5, 806.5, 651)])                                 # in front of the Nanyang Executive Centre
BRICK_YARD = BRICK_YARD.union(g.LineString([(848.9, 690.8), (858.3, 696.5), (871.4, 707.3), (878.2, 716.1), (886.5, 731.2), (890.1, 741.8), (892.7, 758.4), (892.3, 769.2), (888.9, 785.3), (886, 793.3), (875.6, 810.7), (868.1, 819.1), (860.2, 826)]).buffer(6, cap_style=2))      # and up to the foot of the curved block at Nanyang Meadows
BRICK_YARD = BRICK_YARD.union(g.Polygon([(145, 1), (146, 4), (166, 14.5), (168, 9), (164, 1), (151, -4)]))      # the drive at the health centre
# the covered walk on the outer side of Nanyang Circle has a red brick floor
BRICK_YARD = BRICK_YARD.union(g.LineString([(611.6, 57.4), (622.8, 46.6), (628.4, 39.6), (635.4, 24.1), (642.2, 8.6), (659.2, -43.9)]).buffer(1.35, cap_style=2))
# the drive into the chemical engineering block on Nanyang Drive, the parking at the foot of Nanyang Heights
BRICK_YARD = BRICK_YARD.union(g.Polygon([(-302.6, -27), (-302.6, -17.5), (-292.6, -16.5), (-292.6, -22)])).union(g.Polygon([(662.5, 757.5), (668, 751.5), (675, 755), (666, 764)]))
BRICK_ROAD = unary_union([box(390, 548, 446, 628), box(800, 585, 818, 690), box(838, 640, 985, 870), box(818, 612, 918, 662), box(812, 570, 852, 612)])                      # and the drives of Nanyang Meadows
LAYBY = unary_union([g.Polygon([(52, -203.6), (75.4, -227), (72.6, -229.2), (49.4, -206)]),        # brick lay-by on the road side of South Spine
                     g.Polygon([(27, -331.4), (22.3, -335.9), (12.5, -331.5), (20.8, -321.5)])])        # and the drive to the delivery gate of the science school
PAVERS = unary_union([g.Point(b[1], b[2]).buffer(27) for b in HALLS['porches']] + [box(-415, 190, -300, 216), g.Polygon([(815, 975), (831, 975), (852.5, 938), (862, 921), (862, 905), (845, 915), (836, 945), (824, 965)])])       # and the car park road at NIE Block 3, the drive at North Hill
PAVERS = PAVERS.union(g.LineString([(-492, 528), (-490, 516), (-485.5, 497)]).buffer(6, cap_style=2))      # the way in to NIE Block 5
PAVERS = PAVERS.union(box(395, 962, 545, 1010))      # the grey brick drives of Hall 11 and Tamarind Hall
LAYBY = LAYBY.union(g.LineString([(142, 356.8), (150.2, 371)]).buffer(2.7, cap_style=2)).union(g.LineString([(130.8, 360.2), (139.6, 375.6)]).buffer(2.7, cap_style=2))      # the car park of the SIMTech Valley Block
LAYBY = LAYBY.union(g.Polygon([(161, 816.6), (158.6, 820), (168.4, 828), (172.6, 824.6)])).union(g.Polygon([(943, 1154.6), (930.5, 1151.6), (928, 1156), (931, 1161), (949, 1169)]))      # Hall 15 by number 69; the yard at the north gate
LAYBY = LAYBY.union(box(518.4, 281.2, 524.6, 291.8)).union(box(518.4, 293.8, 524.6, 303.2)).union(box(518, 270.4, 524.2, 279.2))      # parking beside Students Walk, below Hall 2
BRICK_YARD = BRICK_YARD.union(g.Polygon([(524, 111.9), (525.1, 107.8), (515, 105), (514, 109.3)])).union(g.Polygon([(517.2, 128.4), (519.7, 128.3), (520.4, 125.8), (512, 124.5), (511.6, 127.6)]))      # tiled ways in to the food hall
LAYBY = LAYBY.union(g.Polygon([(460, 972), (469, 978), (494, 988.5), (497, 986), (512, 992), (512, 1002), (460, 980.5)]))      # the yard with parking in front of the arcade of Hall 11
BROWN_WALK = g.LineString([(664.3, 630), (642.3, 599.9), (605, 578.7)]).buffer(2.4, cap_style=2)      # Nanyang View: a brown floor under the covered walk
UMBRELLAS = [(87.5, -351.5), (90.6, -357.4), (96, -360.8)]                      # white umbrella roofs outside the South Spine canteen
TALL = [[(54.6, -212.8), (74.5, -232.7)], [(79.5, -237.7), (88.5, -246.7)]]                    # tall hedges against a wall
# ---- Yards inside buildings, open to the sky ----
YARDS = [P([(-244, -74), (-206, -74), (-203, -102), (-241, -108)]),                      # Biological Sciences: a lawn with a round pavilion
         P([(72.6, 115), (72.6, 160), (87, 160), (87, 141), (133, 141), (133, 90), (118, 90), (118, 115)]),      # Academic Block North
         P([(18, 283), (47, 283), (56, 300), (50, 312), (28, 298)])]
EXTRA = [(P([(632, 272), (647, 275), (671, 262), (671, 238), (645, 236), (622, 244)]), 'hall', 1),      # the roof over the middle of Hall 2
         (rect(480, 1057, 41, 38, 28).difference(rect(481, 1057, 17, 14, 28)), 'hall', 3)]                 # the square block with a garden in the middle beside Graduate Hall 2
SLOTS = [(703, -84), (727, -108), (625, -138), (652, -161)]                               # Hall 5: rings round a narrow yard
# The map outlines of Halls 9 to 11 include the open porch at the entrance, which is drawn by itself.
YARDS += [shapely.affinity.rotate(box(x - 5.2, y - 4.6, x + 5.2, y + 4.6), -face, origin=(x, y)) for _, x, y, face in HALLS['porches']]
# Hall 14: a high porch with a glass roof over the drive, which src/halls.js draws
YARDS += [P([(98.7, 829.5), (110.8, 838.7), (116.2, 831.5), (103.7, 822.8), (99, 827)])]
# Hall 5: broad steps rise into the front of the building, and the wing beside them stands back behind a planter
YARDS += [P([(684.7, -141.8), (680.2, -135.3), (691.6, -127.3), (696.2, -133.8)]), P([(696.7, -133.5), (694.4, -130.2), (700.5, -125.9), (702.8, -129.2)])]
# Between Halls 4 and 5: an open white roof on columns round the drive, which src/halls.js draws
YARDS += [P([(600.3, -173), (613, -173), (613, -188), (607, -188), (606, -178.5), (600.2, -178.5)])]
# How many storeys a building has, and its walls, where Street View shows something else than the map: a point inside it, storeys, style
SEEN = [((583, 1042), 3, 'redhall'), ((495, 973), 3, 'redhall'), ((471, 770), 2, 'redhall'), ((437, 591), 4, 'redhall'),       # the main buildings of Halls 8 to 11
        ((468, -138), 3, 'hall'), ((-19, 523), 1, 'hall'),
        ((533, 114), 1, 'hall'), ((519, -156), 4, 'hall'), ((573, -169), 4, 'hall'), ((924, 1118), 2, 'hall'), ((582, -46), 2, 'hall'), ((726, 1172), 1, 'hall'),
        ((961, 1188), 1, 'slab'), ((937, 1172), 1, 'slab'), ((916, 1154), 1, 'slab'), ((900, 1131), 1, 'slab'), ((897, 1078), 2, 'hall'),   # low white sheds at the north gate
        ((237, 224), 1, 'hall'), ((240, 251), 1, 'hall'), ((242, 275), 1, 'hall'),          # white houses under orange tiles east of N3.1
        ((488, 808), 1, 'redhall'),         # the low house on the brick road of Hall 9
        ((590, -15), 2, 'hall'), ((598, -30), 2, 'hall'),       # houses on Nanyang Circle
        ((601, 615), 10, 'tower')]                          # Students Walk: one long floor under a red roof; Nanyang Avenue's north end                          # the round building of Hall 4, Hall 16's low building with a grey fan roof
HIGH = [((181, -106), -9.6), ((623, 94), -14.6), ((738, -29), -22.2), ((518, 1064), -27.7), ((682, -126), -16.2), ((471, 770), -12.4), ((124, 821), -21.8), ((568, -118), -13.4), ((520, -110), -13.4), ((533, 114), -14.7)]                                                              # Block S3.1: three storeys above the car park; Blocks 16, 18 and 54
def high(q): return next((h for p, h in HIGH if q.distance(g.Point(p)) < 1), None)
def seen(q, fl, style):
    for p, f, s in SEEN:
        if q.contains(g.Point(p)): return f, s
    return fl, style
# Buildings that step down: a point in the building, then the lower parts and their storeys and roof colour
def _end(x, y, dx, dy, a, b, w):                                            # the part of a long block between a and b metres from its corner
    l = math.hypot(dx, dy); dx, dy = dx / l, dy / l
    return P([(x + dx * u + dy * v, y + dy * u - dx * v) for u, v in ((a, -1), (b, -1), (b, w), (a, w))])
_FRONT = P([(490, -156.8), (620, -174.2), (620, -200), (490, -200)])                 # Hall 4: a low front towards the road, the bedrooms stand behind it
_SBS = P([(-178.2, -125.8), (-256, -143.6), (-256, -165), (-165, -150), (-165, -125.8)])      # Biological Sciences: three floors along the road, the laboratories stand behind
STEPS = [((899, 810), [(P([(884.5, 829.5), (899, 789), (912, 794), (898.5, 833)]), 1)]),      # Learning Vision: one floor with a roof terrace, two floors at the north end
         ((583, 1042), [(_end(560.2, 1046.2, 15.5, 20.4, -1, 27, 17), 1)]),      # Hall 11: a low flat-roofed wing with an arcade at the drive
         ((-210, -130), [(_SBS, 3)]), ((440, 590), [(_end(412.3, 576.9, 17.3, 29.5, -.5, 34.6, 5), 1)]),    # Hall 8: a low kitchen lane under its own tiled roof
         ((495, 973), [(P([(464.2, 980.8), (516, 1001), (519.2, 993), (467.4, 972.8)]), 1.65)]),      # Hall 11: a low white front on a stone foot
         ((-103, 650), [(_end(-126, 632.5, 38, 42.1, -.5, 8.9, 13), 1), (_end(-126, 632.5, 38, 42.1, 8.9, 15.5, 13), 2)]),      # Hall 12: two low tiled houses at the end of Block 57
         ((-90, 617), [(_end(-127.1, 609.1, 21.2, 23.4, -.5, 12.8, 9.8), 1)]),                                          # and one at the end of Block 58
         ((519, -156), [(_FRONT, 1)]), ((573, -169), [(_FRONT, 1)]),
         ((-20, 745), [(_end(-43, 724, 39, 42, 35.5, 41.3, 13), 3), (_end(-43, 724, 39, 42, 41.3, 47.5, 13), 2), (_end(-43, 724, 39, 42, 47.5, 70, 13), 1)]),
         ((471, 294), [(P([(440, 284), (440, 297.2), (500, 295), (500, 280)]), 1)])]           # the shops beside Canteen 2
def stepped(q, fl):
    for p, parts in STEPS:
        if q.distance(g.Point(p)) < 1:
            out = [(q.intersection(a), f) for a, f in parts]
            return [(q.difference(unary_union([a for a, _ in parts])), fl)] + out
    return [(q, fl)]
def opened(q):
    q = q.difference(unary_union(YARDS))
    if q.geom_type == 'Polygon' and not q.interiors and any(q.contains(g.Point(p)) for p in SLOTS):
        yard = q.buffer(-9, join_style='mitre')
        if yard.area > 20: q = q.difference(yard)
    return q

# ---- What the roofs are made of: where, for which styles, tiled or flat, colour ----
H, T = ('hall', 'redhall', 'office', 'brownhall'), ('tower',)
ROOFS = [(box(-40, 440, 140, 660), ('limehall',), 'tile', '#a8654c'), (box(600, 125, 716, 356), H, 'tile', '#75665b'), (box(716, 280, 765, 345), H, 'tile', '#75665b'),                                     # Hall 2
         (box(440, -195, 613, -88), H, 'flat', '#e6e8e8'),                                  # Hall 4
         (box(613, -190, 765, -60), H, 'flat', '#8f8f9c'),        # Hall 5
         (box(590, 600, 612, 640), T, 'tile', '#74483c'), (box(520, 560, 720, 700), T, 'tile', '#74483c'), (box(850, 590, 930, 640), T, 'tile', '#74483c'),      # Nanyang Heights, Nanyang View and the Meadows
         (box(440, 1035, 510, 1080), H, 'flat', '#e2e0d9'),
         (box(640, 700, 790, 850), H, 'tile', '#74483c'), (box(640, 840, 880, 1165), H, 'flat', '#b4b4b0'),                                  # North Hill
         (box(420, 700, 640, 1080), H, 'tile', '#7a5344'),                                  # Halls 8 to 11
         (box(-140, 535, 420, 1010), H, 'tile', '#7a5344'),                                 # Halls 12 to 15
         (box(250, -90, 760, 400), H, 'tile', '#96634c'), (box(590, -440, 800, -200), H, 'tile', '#85503f'),
         (box(-60, 160, 100, 285), H, 'flat', '#d9d6cd')]
TILED = [((452, 289), '#b0714f'), ((-19, 523), '#747a7d'), ((648, -84), '#96634c'), ((791, 548), '#7d4f45'), ((748, 567), '#7d4f45'), ((647, 1066), '#7a5344'), ((242, 275), '#c0653f'), ((236, 253), '#c0653f'), ((237, 224), '#c0653f')]
CAPS = [((714, 298), '#3a6ca6'), ((731, 304), '#3a6ca6'), ((725, 1175), '#8a7f72'), ((720, 1195), '#8a7f72'), ((451, 282), '#dfded8'), ((461, 282), '#dfded8'), ((472, 281), '#dfded8'), ((482, 281), '#dfded8'), ((685, -123), '#8fa9a6'), ((751, 639), '#d8cfc0'), ((477, 308), '#a3a5a2'), ((437, 286), '#a9aaa5'), ((476, 333), '#a9aaa8'), ((-36, -258), '#ddd6c6'), ((-71, -285), '#ddd6c6'), ((741, 247), '#c9c5ba'), ((-184, 536), '#9fb3b6'), ((827, 856), '#b5b0a5'), ((715, -300), '#9a5a4e'), ((640, -330), '#9a5a4e'), ((-252, -60), '#a9a8a2'), ((-298, -120), '#a7a69f'),
        ((-126, 156), '#c9c5bb'), ((-126, 159), '#c9c5bb'), ((-143, 214), '#d5d1c8'), ((-243, 75), '#a3a29a'), ((-194, 76), '#b08a5f'), ((-161, 74), '#cbb88f'), ((-131, 75), '#4f7480'),
        ((-234, 161), '#a9a79f'), ((180, 124), '#7f8f5c'), ((178, 360), '#e3e2dc'), ((-64, 396), '#5f6468'), ((912, 380), '#8b929c'), ((761, 471), '#a5a59f'),
        ((-393, 347), '#cfd0cd'), ((770, 521), '#8d9396'), ((726, 503), '#cfd2cf'), *[(p, '#a9adab') for p in ((909, 460), (924, 460), (926, 469), (933, 473), (935, 455), (936, 461), (942, 472))], ((230, -381), '#c9c3b6')]
# High blocks with tiled roofs round a flat middle: Nanyang Heights, Nanyang View, the Meadows
MANSARD = [box(520, 560, 720, 700), box(850, 590, 930, 640)]
def mansard(q): return any(b.contains(q.representative_point()) for b in MANSARD)
# White stair towers that stand above the tiled roofs, near which corner of a hall they are.
LIFTS = [(46.7, 810.5), (58.8, 760), (163, 866.4), (195.7, 862.4), (172.1, 812), (182.7, 760), (89, 761.8), (159.4, 767), (112.3, 758.8), (97.2, 708), (198, 880), (164.5, 881.5),
         (271.8, 976), (286.8, 949.7), (243.6, 923), (415.3, 974.5), (452.2, 1021.3), (516.5, 1077), (488.5, 909.5), (594.2, 969),
         (487.5, 679.7), (428.6, 668.5), (393.8, 591.5), (386.9, 525), (593.3, 969.6)]
def roof(q, style):
    c = q.representative_point()
    for p, colour in TILED:
        if q.distance(g.Point(p)) < 1: return 'tile', colour
    for p, colour in CAPS:
        if q.distance(g.Point(p)) < 1: return 'flat', colour
    for where, styles, kind, colour in ROOFS:
        if style in styles and where.contains(c): return kind, colour
    return ('tile', '#7a4a3b') if style in H else ('flat', None)

# ---- Solar panels: nearly every large flat roof on campus carries them ----
BARE = [(-36, -258), (-71, -285), (741, 247), (-184, 536), (827, 856), (715, -300), (640, -330), (-252, -60), (-298, -120), (-243, 75), (-194, 76), (-161, 74), (-131, 75), (685, -123),
        (912, 380), (178, 360), (-234, 161), (167, 250), (751, 639), (-126, 156), (-126, 159), (-143, 214), (180, 124), (-393, 347), (-19, 523), (58, 122), (95, 107), (468, -138)]
SPARSE = [(20, -400), (230, -381)]                                                        # only some of the roof is covered
def solar(q, style, tiled, middle=0):
    """Rows of panels that follow the longest side of a roof: middle, direction, length and depth of each.
    middle: how wide the lower strip along the middle of the roof is, if there is one."""
    if tiled or style in ('drum', 'admin', 'grass', 'heritage', 'station', 'pavilion', 'under', 'arc', 'plain', 'reservoir', 'fins') or q.area < 260 or any(q.distance(g.Point(p)) < 1 for p in BARE): return []
    r = list(q.minimum_rotated_rectangle.exterior.coords); k = max((0, 1), key=lambda i: math.dist(r[i], r[i + 1]))
    a = math.atan2(r[k + 1][1] - r[k][1], r[k + 1][0] - r[k][0]); c, s = math.cos(a), math.sin(a); m = q.minimum_rotated_rectangle.centroid
    inner = q.buffer(-1.5, join_style='mitre'); L, D = math.dist(r[k], r[k + 1]), math.dist(r[k + 1], r[(k + 2) % 4]); out = []
    if style == 'auditorium':                # turned like its longest wall
        e = list(q.simplify(1).exterior.coords); i = max(range(len(e) - 1), key=lambda i: math.dist(e[i], e[i + 1])); a = math.atan2(e[i + 1][1] - e[i][1], e[i + 1][0] - e[i][0]); c, s = math.cos(a), math.sin(a); L = D = max(L, D) * 1.3
    n = max(1, int((D - 3) // 5.2)); depth = min(4.4, D - 3.4)
    if middle: n, depth = 2, min(4.4, (D - middle) / 2 - 3.2)
    if depth < 2: return []
    thin = any(q.distance(g.Point(p)) < 1 for p in SPARSE)
    shapely.prepare(inner)
    for j in range(n):
        if thin and j % 3 == 1: continue
        v = (j - .5) * (D + middle) / 2 if middle else (j - (n - 1) / 2) * (D - 3) / n
        at = lambda u, w: (m.x + u * c - w * s, m.y + u * s + w * c)
        us = [-L / 2 + .5 + i for i in range(int(L))]
        fits = [inner.covers(g.LineString([at(u, v - depth / 2), at(u, v + depth / 2)])) for u in us] + [False]
        start = None
        for i, ok in enumerate(fits):
            if ok and start is None: start = i
            if ok or start is None: continue
            long = i - start; parts = max(1, round(long / 16)); piece = long / parts
            if long >= 5:
                for k in range(parts):
                    x, y = at(-L / 2 + start + (k + .5) * piece, v); out.append([round(x, 1), round(y, 1), round(a, 3), round(piece - .9, 1), round(depth, 1)])
            start = None
    return out

# ---- Long twin blocks (N1 to N4, S1 and S2): a lower planted roof runs down the middle ----
TWIN = [((-170, 26), 7), ((-170, 124), 8), ((100, 173), 7), ((100, 76), 7), ((-97, -251), 7), ((-89, -381), 7), ((-14, -306), 7), ((107, -118), 6), ((201, -159), 6), ((136, -224), 6)]
def twin(q):
    """Splits a long block into its high part and its lower middle. Returns None for any other building."""
    for p, wide in TWIN:
        if q.area < 1000 or not q.distance(g.Point(p)) < 1: continue
        r = list(q.minimum_rotated_rectangle.exterior.coords); k = max((0, 1), key=lambda i: math.dist(r[i], r[i + 1]))
        a = math.atan2(r[k + 1][1] - r[k][1], r[k + 1][0] - r[k][0]); L = math.dist(r[k], r[k + 1]); m = q.minimum_rotated_rectangle.centroid; n = max(2, round(L / 60)); step = L / n
        strips = [box(-L / 2 + (i + .5) * step + 6, -wide / 2, -L / 2 + (i + 1.5) * step - 6, wide / 2) for i in range(-1, n)]
        low = shapely.affinity.translate(shapely.affinity.rotate(unary_union(strips), a, origin=(0, 0), use_radians=True), m.x, m.y).intersection(q)
        neat = lambda r: r.buffer(-.2, join_style='mitre').buffer(.2, join_style='mitre')
        return neat(q.difference(low)), neat(low)
    return None

# ---- Courts: middle, length, width, direction of the long side, sport, colour inside and round it ----
A = 75.6                                                                                  # the sports centre is turned like this
COURTS = [(782.7, 309, 27, 15, A, 'basket', '#2b4268', '#6f7f74'), (802, 306, 27, 15, A, 'basket', '#2b4268', '#6f7f74'), (820, 302, 27, 15, A, 'basket', '#2b4268', '#6f7f74'),
          (761, 313, 23, 13.5, A, 'half', '#9c4b40', '#9c4b40')]
COURTS += [(x, y, 23.8, 11, A, 'tennis', '#46568f', '#7d8b74') for x, y in ((870, 326), (884, 319), (899, 315), (860, 287.5), (875, 283.7), (889, 280))]
COURTS += [(x, 518.5, 23.8, 11, 90, 'tennis', '#a04f45', '#2d3a6a') for x in (-310.3, -293.5, -276.1)]
COURTS += [(-311, 475.6, 23.8, 11, 90, 'tennis', '#a04f45', '#2d3a6a'), (-280.5, 489, 6, 6, 90, 'plain', '#a04f45', '#2d3a6a'), (-272.5, 489, 6, 6, 90, 'plain', '#a04f45', '#2d3a6a'),
           (-340.5, 562, 13, 18, 90, 'basket', '#37447c', '#303b70'), (-340.5, 543, 13, 18, 90, 'basket', '#37447c', '#303b70'),
           (372.5, 272, 30, 17, 97, 'futsal', '#5a5fa0', '#5a5fa0'), (391, 291, 18, 10, 97, 'tennis', '#4f7f82', '#4f7f82'),
           (840, 541, 28, 15, -14, 'basket', '#3f6aa8', '#4f7a58'), (900, 535, 28, 15, A, 'basket', '#27324e', '#27324e'), (919, 530, 28, 15, A, 'basket', '#27324e', '#27324e'),
           (858, 880, 24, 13, 60, 'basket', '#3f6aa8', '#4f7a58'), (876.5, 66, 14, 8, 72, 'basket', '#7a8a84', '#7a8a84'),
           (664, -285, 27, 15, 97, 'basket', '#66776e', '#9b5a52'), (683, -287, 27, 15, 97, 'basket', '#66776e', '#9b5a52')]
# The coloured ground that the courts stand on
GRASS_STRIPES = [('#a3aa86', g.LineString([(825.6, 602.7), (841, 588.6)]).parallel_offset(d, 'left').buffer(.42, cap_style=2)) for d in (.9, 2.1, 3.3)]      # grass paving beside the brick road at Nanyang Meadows
GRASS_STRIPES.append(('#b1aea4', g.Polygon([(182.8, 402.4), (210.7, 387), (214.5, 392), (203.5, 402.5), (198, 407), (193, 411.5)])))      # and the concrete yard in front of the workshop
GRASS_STRIPES += [('#a9a79f', g.Polygon([(-66, -309), (-59.4, -315.4), (-53.6, -321.4), (-55.6, -324.6), (-63, -317.6), (-68.4, -311.6)])), ('#a5604c', g.LineString([(589.5, 604.6), (600, 598.6), (614, 590.6)]).buffer(1.1, cap_style=2)), ('#9c4f42', g.Polygon([(648.6, 92.6), (652.6, 84.4), (656, 86.4), (653.4, 91.6)])), ('#6f7174', g.Polygon([(-43.4, -354.6), (-20.6, -331.8), (-16.6, -335.8), (-34, -353.2), (-39.6, -358.4)])), ('#bdb8aa', g.Polygon([(706, 1190), (713, 1186), (717, 1181), (722.4, 1161), (724, 1154), (714, 1150)])), ('#6f7174', g.Polygon([(-153, -218), (-141, -214.4), (-120.6, -194.6), (-116.6, -198.4), (-137, -219.6), (-150, -224)]))]      # concrete in front of the sheds, the service road behind the auditorium
GRASS_STRIPES.append(('#97897d', g.Polygon([(557, 994), (562.6, 994), (566, 1000), (566.6, 1007), (561.5, 1016), (553.5, 1017), (550, 1008)])))      # the brick yard in front of Hall 11
GRASS_STRIPES += [('#606366', g.Polygon([(535.6, -182.6), (553.4, -181.4), (562, -182), (561, -177.4), (545.6, -175.6), (536.8, -177.4)])), ('#b39d97', g.Polygon([(897.6, 116), (896.6, 112), (880, 101.5), (878.6, 104), (892, 113.4)]))]      # asphalt at Hall 4, pink paving at Block 18A
HALL_CLEAR = HALL_CLEAR.union(unary_union([g.Point(x, y).buffer(r) for x, y, r in ((-297, 229, 8), (-299, 240, 6), (-267, 477, 6), (143, 341, 5), (468.4, 301, 7), (478, 300, 5), (700, 642, 6))]))      # late on 30 December
GRASS_STRIPES += [('#9a5a48', g.Polygon([(464.6, 295.8), (471.1, 295.8), (471.8, 306.9), (465.3, 307.3)])), ('#65686b', g.Polygon([(137.6, 353.4), (147.4, 371), (151.6, 371.2), (156.4, 368.2), (145.6, 349.8), (140, 349)]))]      # brick walk at Canteen 2, asphalt at SIMTech
GRASS_STRIPES += [('#8f4a42', g.Polygon([(55.5, 589.5), (58.6, 595.6), (66.8, 605), (81, 592.6), (87, 598.6), (77, 584), (66, 579)])), ('#8d8a84', g.Polygon([(262, 454), (266.6, 461), (273, 467.4), (281, 472.8), (283.8, 472.2), (274.4, 465.6), (269.1, 460.2), (263.6, 452.3)]))]      # brick yard at Hall 3, the drive at ADM
HALL_CLEAR = HALL_CLEAR.union(unary_union([g.Point(x, y).buffer(r) for x, y, r in ((68, 594, 9), (180, 811, 8), (188, 808, 6), (265, 458, 7), (273, 467, 6))]))      # 31 December
PADS = [('#9a5148', P([(706, -243), (717, -222), (744, -206), (772, -222), (770, -252), (712, -250)])), ('#356b48', P([(711, -241), (720, -224), (744, -210), (767, -224), (766, -248), (714, -246)])),
        ('#7d8b74', P([(860, 344.6), (912.4, 330), (894.7, 262.8), (842, 278)])), ('#6f7f74', P([(771, 325), (831, 314), (827, 286), (773, 295)])),
        ('#2d3a6a', box(-319, 501, -267, 537)), ('#2d3a6a', box(-319, 450, -303, 494.7)), ('#2d3a6a', box(-287, 483.7, -266.5, 494.7)), ('#303b70', box(-351, 530, -330, 573)),
        ('#4f7f82', P([(383, 311), (396, 309), (399, 281), (386, 279)])), ('#4f7a58', rect(840, 541, 36, 22, -14)), ('#27324e', rect(909.5, 532.5, 34, 38, A - 90)),
        ('#4f7a58', rect(858, 880, 29, 18, 60)), ('#97453c', rect(870, 533, 26, 16, A)), ('#9b5a52', rect(674, -286, 38, 32, 7)),
        ('#8c4638', P([(-413, 536), (-353, 536), (-351, 432), (-416, 432)])), ('#2f7a4c', P([(-410, 530), (-356, 530), (-359, 437), (-409, 437)]))]
LINES = [[(-410, 530), (-356, 530), (-359, 437), (-409, 437), (-410, 530)], [(-410, 507), (-357, 507)], [(-409.5, 483.7), (-357.6, 483.7)], [(-409, 460.5), (-358.4, 460.5)],
         [(-393.5 + 16 * math.sin(t / 8), 530 - 14.5 * math.cos(t / 8)) for t in range(-12, 13)], [(-393.5 + 16 * math.sin(t / 8), 437 + 14.5 * math.cos(t / 8)) for t in range(-12, 13)]]
# The running track: middle, direction, half length of the straights, inner and outer radius
TRACK = (830, 425, math.degrees(math.atan2(.959, .282)), 42, 36.5, 46.5)
_a = math.radians(TRACK[2]); _ends = [(830 + s * 42 * math.cos(_a), 425 + s * 42 * math.sin(_a)) for s in (-1, 1)]
track_out, field = g.LineString(_ends).buffer(46.5, 48), g.LineString(_ends).buffer(36.5, 48)
_c, _s = math.cos(_a), math.sin(_a)
LANES = [list(g.LineString(_ends).buffer(r, 32).exterior.coords) for r in (36.6, 39.1, 41.6, 44.1, 46.4)]
def _line(u0, v0, u1, v1): return [(830 + u * _c - v * _s, 425 + u * _s + v * _c) for u, v in ((u0, v0), (u1, v1))]
_pitch = [_line(-50, -31, 50, -31), _line(50, -31, 50, 31), _line(50, 31, -50, 31), _line(-50, 31, -50, -31), _line(0, -31, 0, 31)]
for s_ in (-1, 1): _pitch += [_line(s_ * 50, -18, s_ * 35, -18), _line(s_ * 35, -18, s_ * 35, 18), _line(s_ * 35, 18, s_ * 50, 18)]
LINES += _pitch + [[(830 + 9 * math.cos(t / 4), 425 + 9 * math.sin(t / 4)) for t in range(27)]]
D_AREA = field.intersection(g.Point(_ends[1]).buffer(60)).difference(P([(830 + u * _c - v * _s, 425 + u * _s + v * _c) for u, v in ((-90, -60), (52, -60), (52, 60), (-90, 60))]))

# ---- Water and paving ----
POOL = P([(46.5, -16.7), (76.7, -17.4), (66, -28), (38.4, -27)])                          # the reflecting pool by Tan Chin Tuan LT
DECK = P([(13, -13), (82, -11.4), (99, -3), (70, -33.5), (13, -35)])
SWIM = [rect(738, 498, 51, 21, A), rect(768, 510, 20, 6, A), rect(761, 498, 13, 7, A), rect(-427.8, 518.5, 25, 13, -80)]
SWIM_DECK = [rect(747, 500, 62, 46, A), rect(-427.8, 518.5, 31, 19, -80)]
CHC_POOL = rect(337.5, -211.5, 19, 15, 39)
strip = lambda w, *pts: g.LineString(pts).buffer(w / 2, cap_style='flat', join_style='mitre')
BANDS = [DECK, strip(6, (-61, -122), (-75, -137), (-88, -157)), strip(6, (-86, -158), (-51, -184)), box(-45, -60, 5, -50)]
CHC_YARD = unary_union([rect(337.5, -211.5, 31, 27, 39), strip(5, (352, -212), (388, -184)), strip(5, (388, -187), (371, -166)), rect(324, -199, 13, 9, 39)])      # in front of the Chinese Heritage Centre
ROUND = [g.Point(-167, -83).buffer(9.5, 24), box(-158, -95, -112, -69)]                    # the round plaza and the curved steps east of it
NORTH_HILL = box(700, 918, 850, 952)
# The unfinished station at Nanyang Crescent is an open pit, and the viaduct has a gap there.
PIT = P([(-108, 310), (-92, 289), (-20, 322), (66, 350), (66, 396), (0, 396), (-30, 368), (-78, 343)])
GAP = P([(-100, 240), (-40, 240), (80, 360), (66, 400), (20, 400), (-110, 290)])
# Building sites along the new railway, and the earth trail on the forest side of the road.
WORKS = box(-460, -440, -225, 100)
POND = P([(829 + 11 * math.cos(i * 1.257), 86 + 11 * math.sin(i * 1.257)) for i in range(5)])
LAWN = [P([(222, -70), (232, -128), (300, -118), (345, -80), (335, 0), (262, 0), (262, -55)]), P([(25, -110), (80, -60), (104, -40), (106, -62), (60, -112), (35, -140)]), P([(130, -440), (150, -440), (110, -390), (60, -420), (40, -440)])]
COVERED = [[(-83.5, 229.4), (-88, 231.6), (-116.8, 232), (-117.6, 240)], [(453, -130), (462, -124.6), (471, -119.4)],       # up the slope to Hall 4
           [(-33.7, -151.6), (8, -189.5)], [(244, -112), (238, -57)], [(-321.5, 538), (-321.5, 449)]]

# Things that run beside a road, seen in Street View. Kind, road, from, to, how far from the middle of the road, and a point on the right side.
#   site = green fence of a building site, hedge = low hedge, tall = high hedge, rail = crash barrier
ROADSIDE = [('tall', 'Nanyang Avenue', (203, 45), (268, 105), 7.5, (190, 90)), ('tall', 'Nanyang Avenue', (30, -120), (105, -20), 7.5, (30, -40)),
            ('site', 'Nanyang Avenue', (488, 512), (508, 660), 8.5, (440, 590)), ('site', 'Nanyang Avenue', (512, 700), (600, 905), 8, (640, 760)),
            ('site', 'Nanyang Avenue', (548, 800), (690, 1025), 8, (560, 940)),
            ('site', 'Nanyang Drive', (45, 342), (215, 448), 10.5, (80, 440)), ('site', 'Nanyang Drive', (-262, -165), (-226, -385), 8, (-320, -260)),
            ('site', 'Nanyang Crescent', (-360, 200), (-480, 275), 15, (-480, 180)),
            ('site', 'Nanyang Crescent', (770, 1045), (690, 1110), 14, (790, 1110)), ('site', 'Nanyang Crescent', (915, 860), (950, 660), 21, (990, 770)),
            ('tall', 'Nanyang Crescent', (955, 610), (958, 420), 14, (990, 520)), ('tall', 'Nanyang Crescent', (950, 380), (948, 180), 9, (990, 280)),
            ('hedge', 'Nanyang Drive', (300, -448), (600, -250), 6.5, (520, -430)), ('hedge', 'Nanyang Drive', (400, -385), (600, -250), 9, (430, -300)),
            ('rail', 'Nanyang Crescent', (-190, 620), (-60, 745), 5.4, (-200, 740)), ('rail', 'Nanyang Drive', (615, -240), (740, -150), 5.4, (720, -260))]
OFFICE = [(652, -161), (667, -113), (685, -123), (727, -108)]      # white offices with bands of blue-green glass and climbing plants
BROWN = ('Blk 32', 'Blk 33', 'Blk 34', 'Blk 35')                   # brown bands round every storey
HALL_CLEAR = HALL_CLEAR.union(unary_union([g.Point(x, y).buffer(r) for x, y, r in ((77.3, -469.9, 5), (571, 607, 11), (-298.4, 78, 9), (-283, 52, 9), (707, -127.8, 6), (716.8, -132.6, 5), (30.5, 531, 4), (12.2, 542.6, 4), (-7, 632, 9), (-12, 611, 6), (729, 962, 14), (92, -245, 9), (413.5, 983.8, 4), (421.8, 982.6, 3), (425, 1003, 5), (20.7, 536.7, 5), (26, 541, 4), (-285, 74, 15), (-277, 476, 8))]).union(box(496, 1094, 533, 1124)))      # later on 31 December
