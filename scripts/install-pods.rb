require 'cocoapods'

# CocoaPods captures command output as bytes; Node returns UTF-8 paths containing 图书.
module UTF8CommandOutput
  def execute_command(*args)
    super.force_encoding(Encoding::UTF_8)
  end
end
Pod::Executable.singleton_class.prepend(UTF8CommandOutput)
Pod::Command.run(ARGV)
