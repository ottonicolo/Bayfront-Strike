import json

def choose(page, selector, value):
    field=page.locator(selector)
    if field.evaluate("el=>el.nodeName==='SELECT'"):
        raise AssertionError(f'Unexpected browser picker {selector}')
    if field.get_attribute('role')!='combobox':
        raise AssertionError(f'Missing custom control {selector}')
    field.click()
    popup=page.locator('#choicePopup')
    popup.wait_for(state='visible')
    if popup.get_attribute('data-owner')!=field.get_attribute('id'):
        raise AssertionError(f'Wrong list owner for {selector}')
    item=popup.locator('[role=option][data-value='+json.dumps(value)+']')
    item.click()
    popup.wait_for(state='detached')
    if field.evaluate('el=>el.value')!=value:
        raise AssertionError(f'Choice failed for {selector}, {value}')
