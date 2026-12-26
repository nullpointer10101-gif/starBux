const { TonClient, WalletContractV4, internal, toNano } = require('@ton/ton');
const { mnemonicToPrivateKey } = require('@ton/crypto');

async function sendAutoTonPayout(toAddress, amountTon, comment = 'StarBox Payout') {
  const mnemonic = String(process.env.HOT_WALLET_MNEMONIC || '').trim();
  if (!mnemonic) {
    return { ok: false, error: 'HOT_WALLET_MNEMONIC not configured' };
  }

  try {
    const words = mnemonic.split(/\s+/).filter(Boolean);
    const keyPair = await mnemonicToPrivateKey(words);
    const wallet = WalletContractV4.create({ workchain: 0, publicKey: keyPair.publicKey });

    const client = new TonClient({
      endpoint: process.env.TONCENTER_ENDPOINT || 'https://toncenter.com/api/v2/jsonRPC',
      apiKey: process.env.TONCENTER_API_KEY || undefined,
    });

    const contract = client.open(wallet);
    let seqno = 0;
    try {
      seqno = await contract.getSeqno();
    } catch (e) {
      if (String(e.message).includes('429')) {
        await new Promise((r) => setTimeout(r, 1500));
        seqno = await contract.getSeqno();
      } else {
        throw e;
      }
    }

    await contract.sendTransfer({
      seqno,
      secretKey: keyPair.secretKey,
      messages: [
        internal({
          to: toAddress,
          value: toNano(Number(amountTon).toFixed(4)),
          bounce: false,
          body: comment,
        }),
      ],
    });

    return { ok: true, seqno };
  } catch (err) {
    console.error('[TonPayout] Auto-transfer error:', err.message);
    return { ok: false, error: err.message };
  }
}

module.exports = { sendAutoTonPayout };
