require 'fileutils'

def ask(question)
  print(question + ": ")
  STDIN.gets.chomp
end


desc "publish a draft"
task :publish do
  docs = Dir.entries('_drafts/') - ['.', '..']
  puts "which would you like to move to _posts?"
  docs.each_with_index do |item, idx|
    puts "#{idx} - #{item}"
  end
  puts "x - cancel"
  selection = ask("enter your selection")
  exit(0) if selection == 'x'
  selection = selection.to_i
  FileUtils.mv("_drafts/#{docs[selection]}", "_posts/")
  puts("-> _posts/#{docs[selection]}")
end