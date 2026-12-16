using UnrealBuildTool;

public class LastTakeTarget : TargetRules
{
    public LastTakeTarget(TargetInfo target) : base(target)
    {
        Type = TargetType.Game;
        DefaultBuildSettings = BuildSettingsVersion.V5;
        IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_5;
        ExtraModuleNames.Add("LastTake");
    }
}
