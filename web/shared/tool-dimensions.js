// Shared by registry scans and the browser's unsaved manifest preview.
(function(root) {
  const access = [
    ['web','网页界面','在浏览器中打开'],['cli','命令行','通过命令或触发词使用'],
    ['api','API 调用','调用服务接口'],['folder','文件夹','打开本地目录']
  ];
  const states = [
    ['running','运行中','进程正在运行'],['stopped','已停止','本地工具未运行'],
    ['pending','处理中','正在启动或停止'],['attention','需要处理','需要检查配置或启动失败'],
    ['disabled','已停用','工具已停用'],['remote','仅接入','已登记的接口或命令，无需启停本地进程']
  ];
  function accessId(t) {
    if (t.type==='cli'||t.type==='command') return 'cli';
    if (t.type==='folder') return 'folder';
    if (t.type==='api' && t.apiBase) return 'api';
    if (t.type==='group'||t.port||t.ports?.length||t.url) return 'web';
    if (t.type==='api'||t.apiBase) return 'api';
    return t.startCommand||t.stopCommand?'cli':'web';
  }
  function stateId(t,state=t.state || (t.running?'running':'stopped')) {
    if (['unknown','broken','incomplete','orphan','stale_path','start_failed'].includes(state)) return 'attention';
    if (state==='disabled') return 'disabled';
    if (['starting','halting'].includes(state)) return 'pending';
    if (state==='running' || state==='remote') return state;
    const hasProcess = t.startCommand || t.stopCommand || t.ports?.length || t.port || t.processPath;
    if (!hasProcess && (['cli','command'].includes(t.type) || (t.apiBase && !t.projectPath))) return 'remote';
    return 'stopped';
  }
  const api={access,states,accessId,stateId};
  if(typeof module==='object' && module.exports) module.exports=api;
  else root.ToolDimensions=api;
})(globalThis);
