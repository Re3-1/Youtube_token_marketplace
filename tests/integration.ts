import * as anchor from '@project-serum/anchor';
import { Program } from '@project-serum/anchor';
import { Keypair, PublicKey, SystemProgram } from '@solana/web3.js';
import { TOKEN_PROGRAM_ID, createMint, getOrCreateAssociatedTokenAccount, mintTo } from '@solana/spl-token';

describe('channel-marketplace-e2e', () => {
  const provider = anchor.AnchorProvider.local();
  anchor.setProvider(provider);

  const channelProgram = anchor.workspace.Channel as Program;
  const marketplaceProgram = anchor.workspace.Marketplace as Program;

  it('create mint via channel program, mint tokens, list, buy', async () => {
    const authority = provider.wallet.payer; // Keypair

    // 1) Create a mint via Anchor `create_channel` instruction (Anchor will init mint)
    const channelKeypair = Keypair.generate();

    // Derive a PDA for mint authority (for demo, we'll use authority wallet)
    const mintKeypair = Keypair.generate();

    const tx = await channelProgram.methods.createChannel("UC_TEST_CHANNEL", 250, 0, 1000)
      .accounts({
        channel: channelKeypair.publicKey,
        mint: mintKeypair.publicKey,
        mintAuthority: authority.publicKey,
        authority: authority.publicKey,
        systemProgram: SystemProgram.programId,
        tokenProgram: TOKEN_PROGRAM_ID,
        rent: anchor.web3.SYSVAR_RENT_PUBKEY,
      })
      .signers([channelKeypair, mintKeypair])
      .rpc();

    console.log('create_channel tx: ', tx);

    // 2) Create ATAs for seller and buyer and mint using spl-token helper
    const seller = Keypair.generate();
    const buyer = Keypair.generate();

    // Airdrop SOL to participants
    await provider.connection.requestAirdrop(seller.publicKey, 1e9);
    await provider.connection.requestAirdrop(buyer.publicKey, 1e9);

    // If the mint was not created by the program in this test context, create a mint here using spl-token
    // Create mint with authority = authority.publicKey
    const createdMint = await createMint(provider.connection, authority, authority.publicKey, null, 0);

    const sellerAta = await getOrCreateAssociatedTokenAccount(provider.connection, authority, createdMint, seller.publicKey);
    const buyerAta = await getOrCreateAssociatedTokenAccount(provider.connection, authority, createdMint, buyer.publicKey);

    // Mint tokens to seller
    await mintTo(provider.connection, authority, createdMint, sellerAta.address, authority, 100);

    // 3) Seller creates listing on marketplace
    const listingKeypair = Keypair.generate();
    await marketplaceProgram.methods.createListing(new anchor.BN(1_000_000_000), new anchor.BN(10))
      .accounts({
        listing: listingKeypair.publicKey,
        seller: seller.publicKey,
        mint: createdMint,
        systemProgram: SystemProgram.programId,
      })
      .signers([listingKeypair, seller])
      .rpc();

    // 4) Buyer buys listing
    await marketplaceProgram.methods.buyListing()
      .accounts({
        listing: listingKeypair.publicKey,
        seller: seller.publicKey,
        sellerAta: sellerAta.address,
        buyerAta: buyerAta.address,
        buyer: buyer.publicKey,
        creator: authority.publicKey, // channel owner
        channel: channelKeypair.publicKey,
        tokenProgram: TOKEN_PROGRAM_ID,
        systemProgram: SystemProgram.programId,
      })
      .signers([buyer])
      .rpc();

    console.log('buy completed');
  });
});
