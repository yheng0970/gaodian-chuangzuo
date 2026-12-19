# 搞点创作 / Gaodian Chuangzuo

「搞点创作」是一款微信公众号排版编辑器。本仓库存放它的 Mac 与 Windows 发行压缩包，下载对应系统的 zip 后解压即可在本地使用。

**搞点创作** is a WeChat public-account typography editor. This repository holds its Mac and Windows release archives. Download the zip for your system and unzip it to run the app locally.

## 下载 / Download

| 系统 / Platform | 发行包 / Release archive |
| --- | --- |
| macOS | [releases/gaodian-chuangzuo-mac.zip](releases/gaodian-chuangzuo-mac.zip) |
| Windows | [releases/gaodian-chuangzuo-windows.zip](releases/gaodian-chuangzuo-windows.zip) |

**Mac**

1. 下载 [releases/gaodian-chuangzuo-mac.zip](releases/gaodian-chuangzuo-mac.zip)。
2. 解压后打开其中的 `搞点创作.app`（可拖进「应用程序」）。
3. 需要本机已安装官方 Node.js 22.20+、24.5+ 或 26，且 OpenSSL 为 3.5.0 或更高。首次打开若被系统拦截，在应用上右键选择「打开」。

1. Download [releases/gaodian-chuangzuo-mac.zip](releases/gaodian-chuangzuo-mac.zip).
2. Unzip it and open `搞点创作.app` (you can move it into Applications).
3. Official Node.js 22.20+, 24.5+, or 26 is required, with OpenSSL 3.5.0 or later. On first launch, if macOS blocks the app, right-click it and choose Open.

**Windows**

1. 下载 [releases/gaodian-chuangzuo-windows.zip](releases/gaodian-chuangzuo-windows.zip)。
2. 完整解压后，双击 `启动搞点创作.vbs`。它会在后台启动本地服务，并在浏览器打开 `http://localhost:3456`。
3. 需要本机已安装官方 Node.js 22.20+、24.5+ 或 26，且 OpenSSL 为 3.5.0 或更高。

1. Download [releases/gaodian-chuangzuo-windows.zip](releases/gaodian-chuangzuo-windows.zip).
2. Unzip the whole archive, then double-click `启动搞点创作.vbs`. It starts a local server and opens `http://localhost:3456` in the browser.
3. Official Node.js 22.20+, 24.5+, or 26 is required, with OpenSSL 3.5.0 or later.

## 关于这些文件 / About these archives

`releases/` 里的两个 zip 就是当前发行包，请直接下载使用。包内路径为中文，请保持压缩包原样，解压时使用支持 UTF-8 文件名的工具。

The two zip files under `releases/` are the release archives. Download them directly. Paths inside the archives use Chinese filenames, so keep each zip as published and unzip it with a tool that supports UTF-8 names.

| 文件 / File | SHA-256 |
| --- | --- |
| `releases/gaodian-chuangzuo-mac.zip` | `99aa04369c5337ef53c0bfd2b0c947441f3a10c4e138d1b4e4ad57fd8534bfb8` |
| `releases/gaodian-chuangzuo-windows.zip` | `968054059791186a447f85e866877861bea42f9f6eb4f72a4338946197c5cefb` |
