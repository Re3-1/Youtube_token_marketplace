use anchor_lang::prelude::*;
use anchor_spl::token::{self, Mint, Token, TokenAccount, MintTo, InitializeAccount};

declare_id!("CHANNEL1111111111111111111111111111111111111");

#[program]
pub mod channel {
    use super::*;

    // Create channel state and create a mint account (Anchor will CPI to the Token Program to init the mint)
    pub fn create_channel(
        ctx: Context<CreateChannel>,
        channel_id: String,
        royalty_bps: u16,
        decimals: u8,
        total_supply: u64,
    ) -> Result<()> {
        let channel = &mut ctx.accounts.channel;
        channel.owner = *ctx.accounts.authority.key;
        channel.channel_id = channel_id;
        channel.mint = ctx.accounts.mint.key();
        channel.royalty_bps = royalty_bps;
        channel.total_supply = total_supply;

        // Set mint authority to PDA (the program can later sign via seeds if needed)
        Ok(())
    }

    // Mint tokens to a recipient ATA. This requires the mint authority signer passed by the client (could be PDA)
    pub fn mint_to_recipient(ctx: Context<MintToRecipient>, amount: u64) -> Result<()> {
        let cpi_accounts = MintTo {
            mint: ctx.accounts.mint.to_account_info(),
            to: ctx.accounts.recipient_ata.to_account_info(),
            authority: ctx.accounts.mint_authority.to_account_info(),
        };
        let cpi_program = ctx.accounts.token_program.to_account_info();

        // If authority is a PDA, provide signer seeds. For this skeleton we assume authority is signer.
        token::mint_to(CpiContext::new(cpi_program, cpi_accounts), amount)?;
        Ok(())
    }
}

#[account]
pub struct Channel {
    pub owner: Pubkey,
    pub channel_id: String,
    pub mint: Pubkey,
    pub royalty_bps: u16,
    pub total_supply: u64,
}

#[derive(Accounts)]
#[instruction(channel_id: String)]
pub struct CreateChannel<'info> {
    #[account(init, payer = authority, space = 8 + 32 + 4 + 64 + 32 + 2 + 8)]
    pub channel: Account<'info, Channel>,

    // Create a mint account using Anchor's `mint` init constraint. Anchor will CPI to the Token program.
    #[account(
        init,
        payer = authority,
        mint::decimals = decimals,
        mint::authority = mint_authority,
    )]
    pub mint: Account<'info, Mint>,

    /// CHECK: the mint authority can be a Pubkey (PDA or signer). We will pass a signer for this example.
    pub mint_authority: UncheckedAccount<'info>,

    #[account(mut)]
    pub authority: Signer<'info>,
    pub system_program: Program<'info, System>,
    pub token_program: Program<'info, Token>,
    pub rent: Sysvar<'info, Rent>,
}

#[derive(Accounts)]
pub struct MintToRecipient<'info> {
    #[account(mut, has_one = mint)]
    pub channel: Account<'info, Channel>,
    #[account(mut)]
    pub mint: Account<'info, Mint>,
    /// CHECK: mint authority -- signer or PDA
    pub mint_authority: Signer<'info>,
    #[account(mut)]
    pub recipient_ata: Account<'info, TokenAccount>,
    pub token_program: Program<'info, Token>,
}
