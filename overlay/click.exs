import Config

#### Click's own settings, layered on top of Bonfire's Social flavour.
# This file is appended to the Social flavour's config when the image is built
# (see scripts/prepare.sh). Keep every Click change here or in bonfire_click,
# never in Bonfire's own files, so updating Bonfire stays a one-click job.

# Events come first: put the events page at the top of the main menu.
config :bonfire, :ui,
  default_nav_extensions: [
    :bonfire_gatherings,
    :bonfire,
    :bonfire_ui_common,
    :bonfire_ui_social,
    :bonfire_ui_reactions,
    :bonfire_ui_messages,
    :bonfire_files
  ]

# Let people create their own events. Bonfire's events extension ships with
# this switched off ("Event publishing" in instance settings); Click is
# events-first, so it starts on. An admin can still switch it off there.
config :bonfire_gatherings, Bonfire.Gatherings.Events, local_creation: true
config :bonfire, Bonfire.Gatherings.Events, local_creation: true
