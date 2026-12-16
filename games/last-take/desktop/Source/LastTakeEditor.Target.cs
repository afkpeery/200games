using UnrealBuildTool;

public class LastTakeEditorTarget : TargetRules
{
    public LastTakeEditorTarget(TargetInfo target) : base(target)
    {
        Type = TargetType.Editor;
        DefaultBuildSettings = BuildSettingsVersion.V5;
        IncludeOrderVersion = EngineIncludeOrderVersion.Unreal5_5;
        ExtraModuleNames.Add("LastTake");
    }
}
