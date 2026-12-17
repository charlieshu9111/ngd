# 逻辑模块说明（按加载顺序）

- `01-core.js`
- `01b-view-act.js`
- `02-render.js`
- `03-files.js`
- `04-dialogs.js`
- `05-codegen.js`
- `06-validate-import.js`
- `07-bindings.js`
- `08-subnet.js`

模块以普通 <script> 顺序加载，共享全局作用域，因此不同模块里不能出现重复的顶层 const / let 声明。
