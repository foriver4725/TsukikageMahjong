import {chromium} from 'playwright-core'
import {strict as assert} from 'node:assert'
import {mkdir} from 'node:fs/promises'

await mkdir('.tmp',{recursive:true})
const browser=await chromium.launch({channel:'chrome',headless:true})
try {
  const errors=[]
  for(const n of [4,3]){
    const mobile=n===3
    const p=await browser.newPage({viewport:mobile?{width:390,height:844}:{width:1366,height:768},hasTouch:mobile,isMobile:mobile})
    p.on('pageerror',e=>{console.error(e);errors.push(e)})
    p.setDefaultTimeout(5000)
    const click=async act=>p.locator('[data-act="'+act+'"]').first().click()
    const snap=async file=>{
      await p.waitForTimeout(280)
      await p.screenshot({path:'.tmp/'+file+n+'.png'})
    }
    await p.goto(new URL('../月影麻雀.html',import.meta.url).href)
    await click('sound')
    await click('help')
    await click('back')
    if(mobile) await p.getByText('三人麻雀',{exact:true}).click()
    await p.getByText('一局戦',{exact:true}).click()
    await click('levels')
    await p.getByText('上級',{exact:true}).click()
    await click('rules')
    await p.locator('select[data-key="points"]').selectOption('40000')
    await p.getByText('役・ドラ',{exact:true}).click()
    await p.locator('select[data-key="red"]').selectOption('2')
    await p.getByText('ローカル',{exact:true}).click()
    await p.locator('input[data-key="wheel"]').check()
    await click('apply')
    await snap('setup')
    await click('room')
    assert.match(await p.locator('dialog').innerText(), /40,000/)
    await click('start')
    assert.equal(await p.locator('.identity').count(),n)
    assert.equal(await p.locator('.hand-tile').count(),14)
    const before=await p.locator('.hand').innerHTML()
    await click('menu')
    await p.locator('dialog [data-act=read]').click()
    await click('back')
    await click('suspend')
    await p.reload()
    await click('resume')
    assert.equal(await p.locator('.hand').innerHTML(),before)
    await click('speed')
    await click('speed')
    let turns=0
    for(;;){
      const a=await p.waitForFunction(()=>document.querySelector('dialog[open] [data-act=next],.move,.hand-tile:enabled')?.dataset.act)
      const action=await a.jsonValue()
      if(action==='next') break
      assert.ok(++turns<=50)
      if (turns===9) await snap('playing')
      if (await p.locator('[data-act=ron],[data-act=tsumo]').count()) {
        await p.locator('[data-act=ron],[data-act=tsumo]').first().click()
      } else if (await p.locator('[data-act=north]').count()) {
        await click('north')
      } else if (await p.locator('[data-act=pass]').count()){
        if(turns<15){
          await p.locator('.move').first().click()
          if(await p.locator('dialog[open] [data-act=meld]').count()) await click('meld')
        }else await click('pass')
      } else {
        await click('hint')
        if(mobile){
          await p.locator('.hand-tile.hint').first().tap()
          assert.equal(await p.locator('.hand-tile.selected').count(),1)
          await p.locator('.hand-tile.selected').tap()
        } else await p.locator('.hand-tile.hint').first().click()
      }
    }
    console.log(n,turns,await p.locator('dialog').innerText())
    await snap('end')
    await click('next')
    await snap('final')
    await click('again')
    await click('menu')
    await click('quit')
    await click('home')
    assert.equal(await p.locator('.resume').count(),0)
    await p.close()
  }
  assert.equal(errors.length,0)
} finally { await browser.close() }
