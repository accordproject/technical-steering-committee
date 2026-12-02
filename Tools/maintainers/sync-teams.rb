#!/usr/bin/env ruby
# Make the GitHub teams match maintainers.yaml.
#
# For each area it creates the team (a child of @accordproject/maintainers) if it
# is missing, gives it write access to the area's repos, and adds its maintainers.
# It never removes anyone or any access: people in a team but not in the registry
# are listed at the end for a person to remove.
#
# Usage (from the repo root, with gh logged in as an org owner):
#   ruby Tools/maintainers/sync-teams.rb            # apply
#   ruby Tools/maintainers/sync-teams.rb --dry-run  # print what it would do
#
# Needs only the Ruby standard library and the gh CLI.

require "yaml"
require "json"
require "open3"

ORG = "accordproject"
PARENT = "maintainers"
REGISTRY = File.expand_path("../../maintainers.yaml", __dir__)
DRY = ARGV.include?("--dry-run")

def gh(*args)
  out, err, status = Open3.capture3("gh", "api", *args)
  [status.success?, out, err]
end

def write(desc, *args)
  if DRY
    puts "  would #{desc}"
    return true
  end
  ok, _out, err = gh(*args)
  puts(ok ? "  #{desc}" : "  FAILED to #{desc}: #{err.strip}")
  ok
end

ok, out, err = gh("orgs/#{ORG}/teams/#{PARENT}")
abort "Can't read @#{ORG}/#{PARENT}: #{err.strip}" unless ok
parent_id = JSON.parse(out)["id"]

registry = YAML.load_file(REGISTRY)
extras = []

registry.fetch("areas").each do |area, spec|
  team = spec.fetch("team")
  puts "#{area} (@#{ORG}/#{team})"

  exists, = gh("orgs/#{ORG}/teams/#{team}")
  unless exists
    created = write("create team #{team}", "orgs/#{ORG}/teams",
                    "-f", "name=#{team}", "-f", "privacy=closed",
                    "-F", "parent_team_id=#{parent_id}")
    next unless created || DRY
  end

  spec.fetch("repos").each do |repo|
    write("grant push on #{repo}", "-X", "PUT",
          "orgs/#{ORG}/teams/#{team}/repos/#{ORG}/#{repo}", "-f", "permission=push")
  end

  wanted = spec.fetch("maintainers").map { |m| m.fetch("github") }
  wanted.each do |login|
    write("add #{login}", "-X", "PUT",
          "orgs/#{ORG}/teams/#{team}/memberships/#{login}", "-f", "role=member")
  end

  next unless exists
  ok, out, = gh("--paginate", "orgs/#{ORG}/teams/#{team}/members", "-q", ".[].login")
  next unless ok
  down = wanted.map(&:downcase)
  out.split.reject { |l| down.include?(l.downcase) }.each { |l| extras << "#{team}: #{l}" }
end

unless extras.empty?
  puts "\nIn a team but not in maintainers.yaml (not removed):"
  extras.each { |e| puts "  #{e}" }
end
