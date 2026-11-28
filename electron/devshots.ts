import { app, type BrowserWindow } from 'electron';
import fs from 'node:fs';
import path from 'node:path';

/** Developer aid: EDU_SHOTS=<dir> renders every screen to PNG files and exits. Never active in packaged builds. */
export function runShots(win: BrowserWindow, dir: string): void {
  const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
  const js = (code: string) => win.webContents.executeJavaScript(code, true);
  win.webContents.once('did-finish-load', async () => {
    try {
      fs.mkdirSync(dir, { recursive: true });
      win.setContentSize(1429, Number(process.env.EDU_H ?? 900));
      await sleep(800);
      await js(`window.api.invoke('auth:login',{username:'admin',password:'admin123'}).then(()=>window.api.invoke('auth:changePassword',{oldPassword:'admin123',newPassword:'secret123'}))`);
      win.webContents.reload();
      await new Promise<void>((r) => win.webContents.once('did-finish-load', () => r()));
      await sleep(1200);
      const pages = (process.env.EDU_PAGES ?? 'dashboard,students,courses,classes,teachers,schedule,exams,grades,payments,reports,settings,users').split(',');
      for (const p of pages) {
        await js(`location.hash = '#/${p === 'dashboard' ? '' : p}'`);
        await sleep(1200);
        const img = await win.webContents.capturePage();
        fs.writeFileSync(path.join(dir, `${p}.png`), img.toPNG());
      }
      const extra = process.env.EDU_JS;
      if (extra) {
        await js(extra);
        await sleep(1000);
        fs.writeFileSync(path.join(dir, 'extra.png'), (await win.webContents.capturePage()).toPNG());
      }
    } catch (e) { console.error('shots failed', e); }
    app.exit(0);
  });
}
