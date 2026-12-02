use laravel::console::{Console, command};
use laravel::time::civil;

use crate::analytics::{prune, rollup};

/// Recompute daily analytics rollups (today and yesterday by default).
#[command("analytics:rollup")]
pub async fn rollup_command(
    /// First local date to recompute (YYYY-MM-DD).
    #[arg(long)]
    from: Option<civil::Date>,
    /// Last local date to recompute (YYYY-MM-DD), defaults to --from or today.
    #[arg(long)]
    to: Option<civil::Date>,
    console: &mut Console,
) -> laravel::Result<u8> {
    let written = match (from, to) {
        (None, None) => rollup::rollup_recent().await?,
        (from, to) => {
            let today =
                crate::analytics::local_time::local_today(&crate::config::analytics::Analytics::current().timezone)?;
            let from = from.or(to).unwrap_or(today);
            let to = to.unwrap_or(if from > today { from } else { today });
            if to < from {
                console.error("--to harus sama dengan atau setelah --from.");
                return Ok(1);
            }
            let cutoff = prune::retention_cutoff(&crate::config::analytics::Analytics::current())?;
            if from < cutoff {
                console.warn(format!(
                    "Tanggal sebelum {cutoff} di luar masa simpan data mentah; rollup lamanya dipertahankan."
                ));
            }
            rollup::rollup(from, to).await?
        }
    };

    console.success(format!("{written} baris rollup ditulis."));

    Ok(0)
}

/// Delete raw analytics data older than the retention window.
#[command("analytics:prune")]
pub async fn prune_command(console: &mut Console) -> laravel::Result<()> {
    let pruned = prune::prune().await?;

    console.success(format!(
        "Dihapus: {} event, {} sesi, {} pengunjung, {} salt.",
        pruned.events, pruned.sessions, pruned.visitors, pruned.salts
    ));

    Ok(())
}
