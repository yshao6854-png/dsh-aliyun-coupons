# 阿里云代金券余额（DeepSeek Harness 插件）

在 DSH 右侧栏提供一个浮动面板：填入阿里云 AccessKey 后，调用阿里云 BSS OpenAPI
`QueryCashCoupons`，展示每张代金券的面额、余额、生效/失效时间与合计可用余额，支持手动刷新。

## 安装

1. 要求 DSH 版本满足 `^0.3.0-rc.3`（见 package.json 的 engines.dsh）。
2. 解压本压缩包，得到 `dsh-aliyun-coupons` 文件夹。
3. 打开 DSH → **插件（Plugins）** → **添加插件（Add plugin）** → 选择本地目录，选中该文件夹。
4. 安装完成后刷新页面（F5），右侧栏会出现「阿里云代金券」入口卡片。

## 使用

1. 点开右侧栏「阿里云代金券」。
2. 填入 AccessKey ID 与 AccessKey Secret，点「保存」，再点「刷新」。
3. Secret 只保存在本机 DSH 凭据存储中，不回显、不出本机；之后留空即沿用已保存值。

## AccessKey 怎么来

推荐 RAM 子账号（只给查账单权限）：

1. RAM 控制台 → 用户 → 创建用户，访问方式只勾「使用永久 AccessKey 访问」。
2. 创建后立刻复制 AccessKey ID / Secret（Secret 仅显示一次）。
3. 给该用户新增授权：系统策略 `AliyunBSSReadOnlyAccess`（费用中心只读）。

也可用主账号 AccessKey（控制台头像 → AccessKey 管理），但权限过大，不建议。

## 安全说明

- 本插件包**不含任何密钥**。每个人填自己的 AccessKey，查到自己账号的代金券。
- 不要把自己的 AccessKey、`.credentials.yaml` 或凭据截图发给别人。
- 卸载：在 DSH 插件页移除本插件即可，会同时关闭它打开的面板。

## 从 GitHub 安装

```sh
dsh plugin add github:yshao6854-png/dsh-aliyun-coupons
```

或在 DSH 插件页用仓库地址 https://github.com/yshao6854-png/dsh-aliyun-coupons 安装。
