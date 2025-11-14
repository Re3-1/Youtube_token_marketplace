use anchor_lang::prelude::*;
use anchor_spl::token::{self, Token, TokenAccount, Transfer, Mint};
use anchor_lang::system_program;

declare_id!("MARKET111111111111111111111111111111111111");

#[program]
pub mod marketplace {
    use super::*;

    pub fn create_listing(ctx: Context<CreateListing>, price_lamports: u64, amount: u64) -> Result<()> {
        let listing = &mut ctx.accounts.listing;
        listing.seller = *ctx.accounts.seller.key;
        listing.mint = ctx.accounts.mint.key();
        listing.price = price_lamports;
        listing.amount = amount;
        Ok(())
    }

    pub fn buy_listing(ctx: Context<BuyListing>) -> Result<()> {
        let listing = &mut ctx.accounts.listing;
        require!(listing.amount > 0, MarketplaceError::ListingNotActive);

        // Transfer SPL tokens from seller ATA -> buyer ATA
        let cpi_accounts = Transfer {
            from: ctx.accounts.seller_ata.to_account_info(),
            to: ctx.accounts.buyer_ata.to_account_info(),
            authority: ctx.accounts.seller.to_account_info(),
        };
        let cpi_program = ctx.accounts.token_program.to_account_info();
        token::transfer(CpiContext::new(cpi_program, cpi_accounts), listing.amount)?;

        // Calculate royalty
        let royalty_bps = ctx.accounts.channel.royalty_bps as u128;
        let fee = (listing.price as u128 * royalty_bps) / 10_000u128;
        let fee_u64 = fee as u64;
        let seller_amount = listing.price.checked_sub(fee_u64).ok_or(MarketplaceError::Overflow)?;

        // Transfer lamports from buyer to seller
        let ix = anchor_lang::solana_program::system_instruction::transfer(
            ctx.accounts.buyer.key, 
            ctx.accounts.seller.key,
            seller_amount,
        );
        anchor_lang::solana_program::program::invoke(
            &ix,
            &[
                ctx.accounts.buyer.to_account_info(),
                ctx.accounts.seller.to_account_info(),
                ctx.accounts.system_program.to_account_info(),
            ],
        )?;

        // Transfer royalty to creator
        if fee_u64 > 0 {
            let ix2 = anchor_lang::solana_program::system_instruction::transfer(
                ctx.accounts.buyer.key,
                ctx.accounts.creator.key,
                fee_u64,
            );
            anchor_lang::solana_program::program::invoke(
                &ix2,
                &[
                    ctx.accounts.buyer.to_account_info(),
                    ctx.accounts.creator.to_account_info(),
                    ctx.accounts.system_program.to_account_info(),
                ],
            )?;
        }

        // mark listing inactive
        listing.amount = 0;

        Ok(())
    }
}

#[account]
pub struct Listing {
    pub seller: Pubkey,
    pub mint: Pubkey,
    pub price: u64,
    pub amount: u64,
}

#[derive(Accounts)]
pub struct CreateListing<'info> {
    #[account(init, payer = seller, space = 8 + 32 + 32 + 8 + 8)]
    pub listing: Account<'info, Listing>,
    #[account(mut)]
    pub seller: Signer<'info>,
    pub mint: Account<'info, Mint>,
    pub system_program: Program<'info, System>,
}

#[derive(Accounts)]
pub struct BuyListing<'info> {
    #[account(mut, has_one = mint)]
    pub listing: Account<'info, Listing>,
    #[account(mut)]
    pub seller: Signer<'info>,
    #[account(mut)]
    pub seller_ata: Account<'info, TokenAccount>,
    #[account(mut)]
    pub buyer_ata: Account<'info, TokenAccount>,
    #[account(mut)]
    pub buyer: Signer<'info>,
    /// CHECK: creator account to receive royalty
    #[account(mut)]
    pub creator: UncheckedAccount<'info>,
    #[account(mut)]
    pub channel: Account<'info, crate::channel::Channel>,
    pub token_program: Program<'info, Token>,
    pub system_program: Program<'info, System>,
}

#[error_code]
pub enum MarketplaceError {
    #[msg("Listing is not active")]
    ListingNotActive,
    #[msg("Math overflow")]
    Overflow,
}
