from picker import choose
from portable import INTRO, PROFILE, launch_button, mode_select, playing, require
from tutorial import pointer, ready, release_lesson, recapture_lesson

HEROES = {
    'GPT': ('look', 'focus', 'beam', 'view', 'takeoff', 'rise', 'glide', 'descend', 'land'),
    'Gemini': ('look', 'star', 'view', 'takeoff', 'rise', 'glide', 'descend', 'land'),
    'Claude': ('view', 'takeoff', 'rise', 'glide', 'look', 'seal', 'descend', 'land'),
}


def flag(page, role):
    return page.evaluate('name=>localStorage.getItem(name)', INTRO + '.' + role)


def double_jump(page):
    page.keyboard.press('Space')
    page.keyboard.press('Space')


def complete(page, role):
    sequence = HEROES[role]
    ready(page, sequence[0])
    pointer(page, True)
    require(page.locator('#lesson').get_attribute('data-deity') == role, 'Different character in practice')
    require(flag(page, role) is None, 'Lesson cleared before any action')
    if role == 'GPT':
        recapture_lesson(page, sequence[0])
    for index, action in enumerate(sequence):
        print('Practice', role, action, flush=True)
        ready(page, action)
        following = sequence[index + 1] if index + 1 < len(sequence) else 'end'
        if action == 'look':
            page.mouse.move(182, 217)
            page.mouse.move(209, 233, steps=2)
        elif action == 'focus':
            page.mouse.click(459, 312, button='right')
        elif action == 'beam':
            page.mouse.down()
            try:
                ready(page, following)
            finally:
                page.mouse.up()
        elif action in ('star', 'seal'):
            page.mouse.click(514, 305)
        elif action in ('takeoff', 'land'):
            double_jump(page)
        elif action in ('rise', 'descend'):
            key = 'Space' if action == 'rise' else 'Control'
            page.keyboard.down(key)
            try:
                ready(page, following)
            finally:
                page.keyboard.up(key)
        else:
            page.keyboard.press('v' if action == 'view' else 'w')
    ready(page, 'end')
    pointer(page, False)
    page.locator('#introDone').click()
    playing(page)
    require(flag(page, role) == 'done', 'First-use flag missing')
    page.locator(f'#hud[data-deity="{role}"] #magic').wait_for()
    require(page.locator('#hp').text_content() == '2000', 'Wrong health')
    require(not page.locator('#ammo').is_visible(), 'An ordinary weapon is still equipped')


def repeat(page, role):
    action = HEROES[role][0] if role else 'KeyW'
    page.locator('#replay' + (role or 'Intro')).click()
    ready(page, action)
    require((page.locator('#lesson').get_attribute('data-deity') or '') == role, 'Replay opened wrong guide')
    release_lesson(page, action)
    page.locator('#introSkip').click()
    page.locator('body[data-state=options] #replayIntro').wait_for()
    require(page.locator('#lessons button').count() == 4, 'Missing lesson')


def web_characters(page):
    mode_select(page, 'campaign')
    pet = page.locator('#avatar').get_attribute('data-face')
    choose(page, '#avatar', 'god')
    for name, lang in zip(HEROES, ['en', 'zh-Hans', 'zh-Hant']):
        choose(page, '#language', lang)
        choose(page, '#divinity', name)
        require(page.locator('#divineName').inner_text() == name, 'Translated name')
        page.locator('#store').click()
        page.locator('#figureWait').wait_for(state='hidden')
        require(page.locator('#divineTitle').inner_text() == name, 'Incorrect model')
        require(page.locator('#divineView').evaluate('e=>e.width>320&&e.height>320'), 'Empty model preview')
        page.locator('#divineZoom').click()
        page.locator('#divineSpin').click()
        page.locator('#divineEquip').click()
        launch_button(page)
        complete(page, name)
        if name == 'GPT':
            page.keyboard.press('Space')
            page.locator('#world[data-phase=live]').wait_for(state='attached')
            double_jump(page)
            page.locator('#altitude').wait_for(state='visible', timeout=30000)
            page.mouse.down()
            try:
                page.locator('#magic.casting, #magic.spent').wait_for(timeout=30000)
            finally:
                page.mouse.up()
            double_jump(page)
            page.locator('#altitude').wait_for(state='hidden', timeout=30000)
        page.keyboard.press('Escape')
        page.locator('#leave').click()
        page.locator('#play').wait_for()
    launch_button(page)
    playing(page)
    page.keyboard.press('Escape')
    page.locator('#adjust').click()
    repeat(page, '')
    page.locator('#options .close').click()
    page.locator('#resume').click()
    playing(page)
    page.keyboard.press('Escape')
    page.locator('#leave').click()
    page.locator('#settings').click()
    for name in HEROES:
        repeat(page, name)
    page.locator('#options .close').click()
    choose(page, '#avatar', 'animal')
    require(page.locator('#avatar').get_attribute('data-face') == pet, 'Animal changed')
    require(not page.locator('#powerPeek').is_visible(), 'God cover survived changing character')
    require(page.evaluate('localStorage.length===4&&!sessionStorage.length'), 'Unexpected web data')
    print('PASS  Web character previews, all three lessons, casting, flight, replay and wardrobe', flush=True)


def offline_characters(page):
    previous = page.evaluate('k=>localStorage.getItem(k)', PROFILE)
    page.locator('#adjust').click()
    repeat(page, 'Gemini')
    require(page.evaluate('k=>localStorage.getItem(k)', PROFILE) == previous, 'Practice modified the original save')
    page.locator('#options .close').click()
    page.locator('#leave').click()
    mode_select(page, 'campaign')
    choose(page, '#avatar', 'god')
    choose(page, '#divinity', 'Gemini')
    launch_button(page)
    page.locator('#yes').click()
    playing(page)
    page.locator('#hud[data-deity=Gemini] #magic').wait_for()
    page.keyboard.press('Space')
    page.locator('#world[data-phase=live]').wait_for(state='attached')
    double_jump(page)
    page.locator('#altitude').wait_for(timeout=30000)
    page.keyboard.press('Escape')
    page.locator('#resume').wait_for()
    saved = page.evaluate('k=>JSON.parse(localStorage.getItem(k))', PROFILE)
    actor = saved['match']['actors'][0]
    require(actor['flying'] and actor['divinity'] == 'Gemini', 'Missing saved hover')
    require(saved['locker']['worn'] == page.evaluate('k=>JSON.parse(k).locker.worn', previous), 'Outfit lost')
    page.locator('#leave').click()
    choose(page, '#avatar', 'female')
    launch_button(page, 'continue')
    playing(page)
    page.locator('#hud[data-deity=Gemini] #altitude').wait_for(timeout=30000)
    page.keyboard.press('Escape')
    page.locator('#leave').click()
    page.locator('#play').wait_for()
    require(page.locator('#avatar').evaluate('e=>e.value') == 'female', 'Save changed menu choice')
    print('PASS  Offline replay, save integrity, flight and fixed character restoration', flush=True)
