using UnrealBuildTool;

public class AftermarketTarget : TargetRules
{
    public AftermarketTarget(TargetInfo target) : base(target)
    {
        Type = TargetType.Game;
        DefaultBuildSettings = BuildSettingsVersion.V5;
        IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_5;
        ExtraModuleNames.Add("Aftermarket");
    }
}
