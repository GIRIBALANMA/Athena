export function registerTabsTools(server, { bridge }) {
  server.registerTool(
    'list_tabs',
    {
      title: 'List browser tabs',
      description: 'Lists open tabs in the browser the extension is running in.',
      inputSchema: {}
    },
    async () => {
      const tabs = await bridge.callExtension('listTabs', {});
      return { content: [{ type: 'text', text: JSON.stringify(tabs) }] };
    }
  );
}
