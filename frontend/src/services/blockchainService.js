const blockchainService = {
  isMetaMaskInstalled() {
    return typeof window.ethereum !== 'undefined';
  },

  async connectMetaMask() {
    if (!this.isMetaMaskInstalled()) {
      throw new Error('MetaMask is not installed');
    }

    try {
      const accounts = await window.ethereum.request({
        method: 'eth_requestAccounts'
      });

      const chainId = await window.ethereum.request({
        method: 'eth_chainId'
      });

      return {
        address: accounts[0],
        chainId
      };
    } catch (error) {
      throw new Error(error.message || 'Failed to connect wallet');
    }
  }
};

export default blockchainService;