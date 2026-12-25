def spot(loc, to, power, color, wide, r):
    l = bpy.data.lights.new('s', 'SPOT'); l.energy = power; l.color = color; l.spot_size = math.radians(wide); l.spot_blend = .8; l.shadow_soft_size = r; o = bpy.data.objects.new('s', l); o.location = loc; o.rotation_euler = (Vector(to) - Vector(loc)).to_track_quat('-Z', 'Y').to_euler(); S.collection.objects.link(o)
bulb((-1.68, 3.95, -.30), 60, (1, .40, .06), .12)                                      # the lamp behind the tape deck: its glow outlived it
spot((-1.85, 4.1, .05), (-1.75, 3.6, -1.03), 1500, (1, .52, .11), 84, .15)
area((-.6, .6, 3.6), (0, 3.2, -.6), 1.4, 190, (1, .62, .33))                           # room light, from above and behind you
area((-1.5, 1.6, 2.4), (-5, 4.6, 2.2), .8, 120, (1, .74, .52)); area((1.5, 1.6, 2.4), (5, 4.6, 2.2), .8, 260, (1, .74, .52))
area((0, .2, -.4), (0, 2.4, -1.5), 1.5, 22, (1, .58, .28))                             # a little on the drawers
area((0, 7.5, 2.6), (0, 5.2, 1.5), 3, 22, (.45, .72, .9))                              # the night outside
world((.05, .03, .018), .3)
